export function safeErr(err) {
  return (
    err?.response?.data?.error?.message ||
    err?.response?.data?.message ||
    err?.message ||
    String(err)
  );
}

function emit(level, msg, meta = {}) {
  const payload = {
    level,
    msg,
    ...meta,
  };

  const line = JSON.stringify(payload);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const log = {
  info: (msg, meta = {}) => emit("info", msg, meta),
  warn: (msg, meta = {}) => emit("warn", msg, meta),
  error: (msg, meta = {}) => emit("error", msg, meta),
};
