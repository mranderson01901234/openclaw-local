# Gateway Config Preflight

The agent runs a preflight check before starting the OpenClaw runtime to ensure the gateway configuration is valid.

## What Gets Checked

1. **Config file existence** - Verifies the OpenClaw config file exists at the resolved path
2. **gateway.mode presence** - Ensures `gateway.mode` is set in the config

## Config File Resolution

The config path is resolved in this order:

1. `OPENCLAW_CONFIG_PATH` environment variable (explicit full path)
2. `OPENCLAW_STATE_DIR` + `/config.json5` or `/config.json`
3. Default: `~/.openclaw/config.json5` or `~/.openclaw/config.json`

## Behavior

### On Missing Config File

POST `/start` returns HTTP 400:

```json
{
  "ok": false,
  "code": "PREFLIGHT_FAILED",
  "message": "Config file not found: /path/to/config.json5",
  "details": {
    "configPath": "/path/to/config.json5",
    "configExists": false,
    "gatewayModePresent": false,
    "patched": false,
    "error": "Config file not found: /path/to/config.json5"
  }
}
```

Docker containers are NOT started.

### On Missing gateway.mode

The preflight automatically patches `gateway.mode` to `"local"` and proceeds with startup.

The response includes preflight details:

```json
{
  "success": true,
  "preflight": {
    "ok": true,
    "configPath": "/path/to/config.json5",
    "configExists": true,
    "gatewayModePresent": true,
    "gatewayModeValue": "local",
    "patched": true
  }
}
```

### On Valid Config

Startup proceeds normally. The response includes preflight details showing no patching was needed.

## Supported Formats

The preflight supports both `.json` and `.json5` config files. JSON5 allows:
- Single-line comments (`//`)
- Multi-line comments (`/* */`)
- Trailing commas

## Testing

Run preflight unit tests:

```bash
pnpm test:preflight
```
