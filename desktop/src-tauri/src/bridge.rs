use std::collections::HashMap;
use std::io::{self, BufRead, BufReader, Read, Write};
use std::path::Path;
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::{mpsc, Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

const OFFLINE: &str = "offline";
const TIMEOUT: Duration = Duration::from_secs(30);
const NODE: &str = if cfg!(windows) { "node.exe" } else { "node" };

struct Pipe {
    input: Option<ChildStdin>,
    next: u64,
    pending: HashMap<u64, mpsc::Sender<String>>,
}

impl Pipe {
    fn close(&mut self) {
        self.input.take(); // EOF tells Core to revoke and cancel, even without pagehide.
        self.pending.clear();
    }
}

pub struct Bridge {
    pipe: Arc<Mutex<Pipe>>,
    child: Mutex<Option<Child>>,
}

impl Bridge {
    pub fn start(runtime: &Path, app_data: &Path) -> io::Result<Self> {
        if !runtime.is_absolute() || !app_data.is_absolute() {
            return Err(io::ErrorKind::InvalidInput.into());
        }
        // The renderer cannot choose an executable, a script, flags or a directory.
        let mut command = Command::new(runtime.join(NODE));
        command
            .current_dir(runtime)
            .args(["--no-global-search-paths", "desktop/worker.mjs"])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .env_clear()
            .env("KENET_APP_DATA", app_data)
            .env("PATH", runtime);
        for name in ["SystemRoot", "WINDIR", "TEMP", "TMP", "TMPDIR"] {
            if let Some(value) = std::env::var_os(name) {
                command.env(name, value);
            }
        }
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            command.creation_flags(0x08000000); // CREATE_NO_WINDOW
        }
        let mut child = command.spawn()?;
        let output = child.stdout.take().expect("piped stdout");
        let pipe = Arc::new(Mutex::new(Pipe {
            input: child.stdin.take(),
            next: 1,
            pending: HashMap::new(),
        }));
        let bridge = Self {
            pipe: pipe.clone(),
            child: Mutex::new(Some(child)),
        };
        thread::Builder::new()
            .name("kenet-core".into())
            .spawn(move || {
                let mut reader = BufReader::new(output);
                while let Some((id, body)) = read_reply(&mut reader) {
                    let Ok(mut pipe) = pipe.lock() else { break };
                    let Some(reply) = pipe.pending.remove(&id) else {
                        break;
                    };
                    let _ = reply.send(body);
                }
                if let Ok(mut pipe) = pipe.lock() {
                    pipe.close();
                }
            })?;
        Ok(bridge)
    }

    pub fn request(&self, message: &str) -> Result<String, &'static str> {
        if message.is_empty() || message.len() > 512 || message.contains(['\r', '\n', '\t']) {
            return Err("invalid");
        }
        let (tx, rx) = mpsc::channel();
        {
            let mut pipe = self.pipe.lock().map_err(|_| OFFLINE)?;
            if pipe.pending.len() >= 4 {
                return Err("busy");
            }
            let id = pipe.next;
            let frame = format!("{id}\t{message}\n");
            let input = pipe.input.as_mut().ok_or(OFFLINE)?;
            if input.write_all(frame.as_bytes()).is_err() {
                pipe.close();
                return Err(OFFLINE);
            }
            pipe.next += 1;
            pipe.pending.insert(id, tx);
        }
        // A revoke can go through immediately while a previous call is waiting.
        // Never retry a lost response or revive an old session on another worker.
        rx.recv_timeout(TIMEOUT).map_err(|_| {
            self.stop();
            OFFLINE
        })
    }

    pub fn stop(&self) {
        if let Ok(mut pipe) = self.pipe.lock() {
            pipe.close();
        }
        let Some(mut child) = self.child.lock().ok().and_then(|mut slot| slot.take()) else {
            return;
        };
        let deadline = Instant::now() + Duration::from_secs(3);
        while Instant::now() < deadline {
            match child.try_wait() {
                Ok(Some(_)) => return,
                Ok(None) => thread::sleep(Duration::from_millis(20)),
                Err(_) => break,
            }
        }
        let _ = child.kill();
        let _ = child.wait();
    }
}

impl Drop for Bridge {
    fn drop(&mut self) {
        self.stop();
    }
}

fn read_reply(reader: &mut impl BufRead) -> Option<(u64, String)> {
    let mut line = String::new();
    reader.take(64 * 1024).read_line(&mut line).ok()?;
    let (id, body) = line.strip_suffix('\n')?.split_once('\t')?;
    Some((id.parse().ok()?, body.to_owned()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bounded_framing() {
        let mut lines = &b"2\t{}\n1\t{\"error\":\"invalid\"}\n3\t{}"[..];
        assert_eq!(read_reply(&mut lines), Some((2, "{}".into())));
        assert_eq!(read_reply(&mut lines).unwrap().0, 1);
        assert_eq!(read_reply(&mut lines), None);
        assert_eq!(read_reply(&mut &b"unknown\t{}\n"[..]), None);
        let long = format!("4\t{}\n", "x".repeat(65536));
        assert_eq!(read_reply(&mut long.as_bytes()), None);
    }

    #[test]
    fn packaged_core_round_trip_and_eof() {
        let runtime = std::env::current_dir().unwrap().join("runtime");
        let data = std::env::temp_dir().join(format!("kenet-check-{}", std::process::id()));
        std::fs::create_dir(&data).unwrap();
        let core = Bridge::start(&runtime, &data).unwrap();
        for bad in ["", "{}\n2\t{}", "a\rb", &"x".repeat(513)] {
            assert_eq!(core.request(bad), Err("invalid"));
        }
        let input = format!(r#"{{"action":"baslat","owner":"{}"}}"#, "a".repeat(48));
        let reply = core.request(&input).unwrap();
        assert!(reply.contains(r#""mode":"free""#));
        assert_eq!(reply.matches(r#""status":"ready""#).count(), 3);
        assert_eq!(reply.matches(r#""enabled":false"#).count(), 5);
        assert!(reply.contains(r#""available":true"#));
        assert!(data.join("connections.sqlite").is_file());
        assert_eq!(core.request("{}").unwrap(), r#"{"error":"invalid"}"#);
        core.stop();
        assert_eq!(core.request(&input), Err(OFFLINE));
        std::fs::remove_dir_all(data).unwrap();
    }
}
