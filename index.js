require('./polyfills');
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { REST, Routes } = require('discord.js');
const { generateDependencyReport } = require('@discordjs/voice');
const { handleVoiceStateUpdate } = require('./utils/autoLeave');

const deployCommands = async () => {
  try {
    const commands = [];
    const commandFiles = fs.readdirSync(path.join(__dirname, 'commands')).filter(file => file.endsWith('.js'));
    for (const file of commandFiles) {
      const command = require(`./commands/${file}`);
      if ('data' in command && 'execute' in command) {
        commands.push(command.data.toJSON());
      } else {
        console.log(`[WARNING] The command at ./commands/${file} is missing a required "data" or "execute" property.`);
      }
    }
    const res = new REST().setToken(process.env.BOT_TOKEN);
    console.log(`Started refreshing ${commands.length} application (/) commands.`);

    await res.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: commands },
    );

    console.log('Successfully reloaded application (/) commands.');
  } catch (error) {
    console.error('Error deploying commands:', error);
  }
};

const {
  Client,
  GatewayIntentBits,
  Collection,
  ActivityType,
  PresenceUpdateStatus,
  Events,
  MessageFlags
} = require('discord.js');

// The bot only reacts to interactions and voice changes, so it needs no message intents.
// GuildMembers is privileged; /votekick uses it to count members.
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

client.commands = new Collection();

const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
  const filePath = path.join(commandsPath, file);
  const command = require(filePath);
  if ('data' in command && 'execute' in command) {
    client.commands.set(command.data.name, command);
  } else {
    console.log(`[WARNING] The command at ${filePath} is missing a required "data" or "execute" property.`);
  }
}

client.once(Events.ClientReady, async () => {
  console.log(`Ready! Logged in as ${client.user.tag}`);

  await deployCommands();
  console.log('Commands deployed globally.');

  const statusType = process.env.BOT_STATUS || 'online';
  const activityType = process.env.ACTIVITY_TYPE || 'PLAYING';
  const activityName = process.env.ACTIVITY_NAME || 'Discord';

  const activityTypeMap = {
    'PLAYING': ActivityType.Playing,
    'STREAMING': ActivityType.Streaming,
    'LISTENING': ActivityType.Listening,
    'WATCHING': ActivityType.Watching,
    'COMPETING': ActivityType.Competing
  };

  const statusMap = {
    'online': PresenceUpdateStatus.Online,
    'idle': PresenceUpdateStatus.Idle,
    'dnd': PresenceUpdateStatus.DoNotDisturb,
    'invisible': PresenceUpdateStatus.Invisible
  };

  client.user.setPresence({
    status: statusMap[statusType],
    activities: [{
      name: activityName,
      type: activityTypeMap[activityType]
    }]
  });

  console.log(`Bot status set to: ${statusType}`);
  console.log(`Bot activity set to: ${activityType} ${activityName}`);
});

// Without a listener, an emitted 'error' event throws and crashes the process.
client.on(Events.Error, (error) => console.error('Discord client error:', error));

client.on(Events.VoiceStateUpdate, (oldState, newState) => {
  handleVoiceStateUpdate(oldState, newState);
});

client.on(Events.InteractionCreate, async interaction => {
  if (interaction.isAutocomplete()) {
    const command = client.commands.get(interaction.commandName);
    if (!command?.autocomplete) return;

    try {
      await command.autocomplete(interaction);
    } catch (error) {
      console.error(error);
    }
    return;
  }

  if (interaction.isButton()) {
    // Each command's handleButton returns true when the button is one of its own.
    for (const command of client.commands.values()) {
      if (!command.handleButton) continue;

      try {
        const handled = await command.handleButton(interaction);
        if (handled) return;
      } catch (error) {
        console.error(error);
        const payload = { content: 'There was an error processing that button.', flags: MessageFlags.Ephemeral };
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp(payload).catch(() => {});
        } else {
          await interaction.reply(payload).catch(() => {});
        }
        return;
      }
    }
  }

  if (!interaction.isChatInputCommand()) return;

  const command = client.commands.get(interaction.commandName);

  if (!command) {
    return;
  }

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(error);
    // The interaction may have expired; if this reply throws, the unhandled rejection kills the bot.
    const payload = { content: 'There was an error while executing this command!', flags: MessageFlags.Ephemeral };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(payload).catch(() => {});
    } else {
      await interaction.reply(payload).catch(() => {});
    }
  }
});

(async () => {
  const sodium = require('libsodium-wrappers');
  await sodium.ready;
  console.log('Voice encryption ready (libsodium).');
  console.log(generateDependencyReport());
  client.login(process.env.BOT_TOKEN);
})();
