const { SlashCommandBuilder } = require('discord.js');

module.exports = {
    category: 'utility',
    usage: '/ping',
    permissions: 'None',

    data: new SlashCommandBuilder().setName('ping').setDescription('Replies with Pong and latency information!'),
    async execute(interaction) {
        const { resource } = await interaction.reply({ content: 'Pinging....', withResponse: true });
        const pingTime = resource.message.createdTimestamp - interaction.createdTimestamp;
        await interaction.editReply(`Pong! Latency is ${pingTime}ms\nAPI Latency is ${Math.round(interaction.client.ws.ping)}ms`);
    },
};