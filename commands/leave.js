const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { getVoiceConnection } = require('@discordjs/voice');
const musicManager = require('../musicManager');
const { rejectIfNotListening } = require('../utils/voice');
const { clearAutoLeaveTimer } = require('../utils/autoLeave');

module.exports = {
    category: 'music',
    usage: '/leave',
    permissions: 'None',

    data: new SlashCommandBuilder()
        .setName('leave')
        .setDescription('Stops the music and leaves the voice channel'),

    async execute(interaction) {
        if (await rejectIfNotListening(interaction)) return;

        const connection = getVoiceConnection(interaction.guild.id);

        if (!connection) {
            return interaction.reply({ content: 'I am not in a voice channel!', flags: MessageFlags.Ephemeral });
        }

        musicManager.clear(interaction.guild.id);
        clearAutoLeaveTimer(interaction.guild.id);
        connection.destroy();

        return interaction.reply('👋 Left the voice channel.');
    },
};
