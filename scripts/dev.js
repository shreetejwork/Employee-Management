import { spawn } from "node:child_process";
import net from "node:net";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const port = Number(process.env.PORT || 3000);
let frontend;
let stopping = false;

const backend = spawn(
  process.execPath,
  [fileURLToPath(new URL("server.js", root))],
  { cwd: fileURLToPath(root), stdio: "inherit" },
);

const stop = (code = 0) => {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  frontend?.kill("SIGTERM");
  backend.kill("SIGTERM");
};

backend.on("error", (error) => {
  console.error("Could not start the backend:", error.message);
  stop(1);
});
backend.on("exit", (code) => {
  if (!stopping) {
    console.error(`Backend exited${code === null ? "" : ` with code ${code}`}.`);
    stop(code || 1);
  }
});

process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());

const waitForBackend = async () => {
  const deadline = Date.now() + 20000;

  while (!stopping && Date.now() < deadline) {
    const connected = await new Promise((resolve) => {
      const socket = net.createConnection({ host: "127.0.0.1", port });
      socket.once("connect", () => {
        socket.destroy();
        resolve(true);
      });
      socket.once("error", () => resolve(false));
    });

    if (connected) return true;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  return false;
};

if (await waitForBackend()) {
  frontend = spawn(
    process.execPath,
    [fileURLToPath(new URL("../node_modules/vite/bin/vite.js", import.meta.url)), "--host", "0.0.0.0"],
    { cwd: fileURLToPath(root), stdio: "inherit" },
  );
  frontend.on("error", (error) => {
    console.error("Could not start the frontend:", error.message);
    stop(1);
  });
  frontend.on("exit", (code) => {
    if (!stopping) stop(code || 1);
  });
} else if (!stopping) {
  console.error(`Backend did not open port ${port} within 20 seconds.`);
  stop(1);
}
