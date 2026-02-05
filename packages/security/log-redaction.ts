export const redactSecrets = (message: string, secrets: string[]): string => {
  let redacted = message;
  secrets.forEach((secret) => {
    if (!secret) return;
    redacted = redacted.split(secret).join('[REDACTED]');
  });
  return redacted;
};
