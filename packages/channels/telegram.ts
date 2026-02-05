import { MessagingChannel } from '../contracts/types';

const telegram: MessagingChannel = {
  id: 'telegram',
  displayName: 'Telegram',
  validateConfig(config) {
    if (!config.botToken || !config.chatId) {
      return { valid: false, reason: 'botToken and chatId are required' };
    }
    return { valid: true };
  },
  buildRuntimeEnv(config) {
    return {
      TELEGRAM_BOT_TOKEN: String(config.botToken),
      TELEGRAM_CHAT_ID: String(config.chatId),
    };
  },
};

export default telegram;
