const {
    joinVoiceChannel,
    getVoiceConnection,
    entersState,
    VoiceConnectionStatus,
} = require('@discordjs/voice');
const { MessageFlags } = require('discord.js');

// Music controls belong to the people listening: anyone outside the bot's voice channel is told to join it.
// Returns true when it has replied with that refusal.
async function rejectIfNotListening(interaction) {
    const botChannelId = getVoiceConnection(interaction.guild.id)?.joinConfig.channelId;

    if (!botChannelId || interaction.member.voice.channelId === botChannelId) {
        return false;
    }

    await interaction.reply({ content: `Join <#${botChannelId}> to control the music.`, flags: MessageFlags.Ephemeral });
    return true;
}

function logVoiceState(connection, oldState, newState) {
    const guildId = connection.joinConfig.guildId;
    console.log(`[voice:${guildId}] ${oldState.status} -> ${newState.status}`);
}

function attachConnectionHandlers(connection) {
    connection.on('stateChange', (oldState, newState) => {
        logVoiceState(connection, oldState, newState);
    });

    connection.on(VoiceConnectionStatus.Disconnected, async (_oldState, newState) => {
        console.warn(
            `[voice:${connection.joinConfig.guildId}] disconnected (${newState.reason ?? 'unknown'})`,
        );

        try {
            await Promise.race([
                entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
                entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
            ]);
        } catch {
            if (connection.state.status !== VoiceConnectionStatus.Destroyed) {
                connection.destroy();
            }
        }
    });
}

const LEAVE_RETRY_MS = 5_000;
const LEAVE_RETRY_LIMIT = 60;

// discord.js drops voice messages while its connection to Discord is reconnecting (Discord asks for that now and
// then; network drops and sleep cause it too), and VoiceConnection.destroy() ignores that. A leave sent then is lost
// and the bot stays visible in the channel, so keep resending a dropped leave until it gets through.
// ponytail: gives up after 5 minutes of retries.
function resendDroppedLeave(guild) {
    return (methods) => {
        const adapter = guild.voiceAdapterCreator(methods);

        const retry = (payload, attempt) => setTimeout(() => {
            if (getVoiceConnection(guild.id)) {
                return; // the bot rejoined since; that connection is in charge now
            }

            if (adapter.sendPayload(payload)) {
                console.log(`[voice:${guild.id}] left the voice channel after Discord reconnected`);
            } else if (attempt < LEAVE_RETRY_LIMIT) {
                retry(payload, attempt + 1);
            }
        }, LEAVE_RETRY_MS);

        return {
            ...adapter,
            sendPayload(payload) {
                const sent = adapter.sendPayload(payload);

                if (!sent && payload.d.channel_id === null) {
                    console.warn(`[voice:${guild.id}] Discord connection is reconnecting; will leave the voice channel once it's back.`);
                    retry(payload, 1);
                }

                return sent;
            },
        };
    };
}

function connectToChannel(channel) {
    const guildId = channel.guild.id;
    const existing = getVoiceConnection(guildId);

    if (
        existing &&
        existing.joinConfig.channelId === channel.id &&
        existing.state.status !== VoiceConnectionStatus.Destroyed
    ) {
        return existing;
    }

    if (existing) {
        existing.destroy();
    }

    const connection = joinVoiceChannel({
        channelId: channel.id,
        guildId,
        adapterCreator: resendDroppedLeave(channel.guild),
        selfDeaf: true,
        selfMute: false,
    });

    attachConnectionHandlers(connection);
    return connection;
}

async function waitUntilReady(connection, timeoutMs = 60_000) {
    if (connection.state.status === VoiceConnectionStatus.Ready) {
        return;
    }

    if (connection.state.status === VoiceConnectionStatus.Destroyed) {
        throw new Error('Voice connection was destroyed before it became ready.');
    }

    await entersState(connection, VoiceConnectionStatus.Ready, timeoutMs);
}

module.exports = {
    attachConnectionHandlers,
    connectToChannel,
    rejectIfNotListening,
    waitUntilReady,
};
