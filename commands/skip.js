const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const musicManager = require('../musicManager');
const { rejectIfNotListening } = require('../utils/voice');

module.exports = {
    category: 'music',
    usage: '/skip',
    permissions: 'None',

    data: new SlashCommandBuilder()
        .setName('skip')
        .setDescription('Skip the current song'),

    async execute(interaction) {
        if (await rejectIfNotListening(interaction)) return;

        const currentSong =
            musicManager.getCurrentSong(interaction.guild.id);

        if (!currentSong) {
            return interaction.reply({
                content: 'Nothing is playing.',
                flags: MessageFlags.Ephemeral,
            });
        }

        musicManager.skip(interaction.guild.id);

        await interaction.reply(
            `⏭️ Skipped **${currentSong.title}**`
        );
    },
};