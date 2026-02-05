import { MessagingChannel } from '../contracts/types';

const whatsapp: MessagingChannel = {
  id: 'whatsapp',
  displayName: 'WhatsApp',
  validateConfig(config) {
    if (!config.accountSid || !config.authToken) {
      return { valid: false, reason: 'accountSid and authToken required for WhatsApp' };
    }
    return { valid: true };
  },
  buildRuntimeEnv(config) {
    return {
      WHATSAPP_ACCOUNT_SID: String(config.accountSid),
      WHATSAPP_AUTH_TOKEN: String(config.authToken),
    };
  },
};

export default whatsapp;
