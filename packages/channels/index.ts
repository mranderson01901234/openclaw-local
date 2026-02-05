import telegram from './telegram';
import discord from './discord';
import whatsapp from './whatsapp';

export const channels = [telegram, discord, whatsapp];

export const channelRegistry = new Map(channels.map((channel) => [channel.id, channel]));

export const registerChannel = (channel: typeof telegram) => {
  channelRegistry.set(channel.id, channel);
};

// Extension seam for new channels: register the channel module here or via registerChannel.
