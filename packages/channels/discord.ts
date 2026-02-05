import { MessagingChannel } from '../contracts/types';

const discord: MessagingChannel = {
  id: 'discord',
  displayName: 'Discord',
  validateConfig(config) {
    if (!config.webhookUrl) {
      return { valid: false, reason: 'webhookUrl is required for Discord' };
    }
    return { valid: true };
  },
  buildRuntimeEnv(config) {
    return {
      DISCORD_WEBHOOK_URL: String(config.webhookUrl),
    };
  },
};

export default discord;
