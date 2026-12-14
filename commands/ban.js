const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');

module.exports = {
    category: 'moderation',
    usage: '/ban <target> [reason]',
    permissions: 'Ban Members',

    data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Ban a user from the server')
    .addUserOption(option =>
        option.setName('target')
            .setDescription('The user to ban')
            .setRequired(true))
    .addStringOption(option => 
        option.setName('reason')
            .setDescription('Reason for banning')
            .setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),
    async execute(interaction) {
        const targetUser = interaction.options.getUser('target');
        const reason = interaction.options.getString('reason') || 'No reason provided';

        if (!interaction.member.permissions.has(PermissionFlagsBits.BanMembers)) {
            return interaction.reply({ content: 'You do not have permission to use this command.', flags: MessageFlags.Ephemeral });
        }

        const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
        if (!member) {
            return interaction.reply({ content: 'User not found in the server.', flags: MessageFlags.Ephemeral });
        }

        // bannable only checks the bot's role, so also stop moderators banning someone at or above their own.
        if (interaction.user.id !== interaction.guild.ownerId &&
            member.roles.highest.comparePositionTo(interaction.member.roles.highest) >= 0) {
            return interaction.reply({ content: 'You cannot ban someone whose highest role is equal to or above yours.', flags: MessageFlags.Ephemeral });
        }

        if (!member.bannable) {
            return interaction.reply({ content: 'I cannot ban this user. They may have higher permissions than me.', flags: MessageFlags.Ephemeral });
        }

        try {
            await member.ban({ reason });
            await interaction.reply({ content: `Successfully banned ${targetUser.tag} from the server.\nReason: ${reason}` });
        }catch (error) {
            console.error(`Failed to ban user: ${error}`);
            return interaction.reply({ content: 'There was an error trying to ban this user.', flags: MessageFlags.Ephemeral });
        }
    }
}