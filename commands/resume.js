const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const musicManager = require('../musicManager');
const { rejectIfNotListening } = require('../utils/voice');

module.exports = {
    category: 'music',
    usage: '/resume',
    permissions: 'None',

    data: new SlashCommandBuilder()
        .setName('resume')
        .setDescription('Resume playback'),

    async execute(interaction) {
        if (await rejectIfNotListening(interaction)) return;

        const resumed = musicManager.resume(interaction.guild.id);

        if (!resumed) {
            return interaction.reply({
                content: 'Nothing is paused right now.',
                flags: MessageFlags.Ephemeral,
            });
        }

        await interaction.reply(
            '▶️ Playback resumed.'
        );
    },
};
