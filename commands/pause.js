const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const musicManager = require('../musicManager');
const { rejectIfNotListening } = require('../utils/voice');

module.exports = {
    category: 'music',
    usage: '/pause',
    permissions: 'None',

    data: new SlashCommandBuilder()
        .setName('pause')
        .setDescription('Pause the current song'),

    async execute(interaction) {
        if (await rejectIfNotListening(interaction)) return;

        const paused = musicManager.pause(interaction.guild.id);

        if (!paused) {
            return interaction.reply({
                content: 'Nothing is playing right now.',
                flags: MessageFlags.Ephemeral,
            });
        }

        await interaction.reply(
            '⏸️ Playback paused.'
        );
    },
};
