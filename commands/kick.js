const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');

module.exports = {
    category: 'moderation',
    usage: '/kick <target> [reason]',
    permissions: 'Kick Members',

    data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Kick a user from the server')
    .addUserOption(option =>
        option.setName('target')
            .setDescription('The user to kick')
            .setRequired(true))
    .addStringOption(option => 
        option.setName('reason')
            .setDescription('Reason for kicking')
            .setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),
    async execute(interaction) {
        const targetUser = interaction.options.getUser('target');
        const reason = interaction.options.getString('reason') || 'No reason provided';

        if (!interaction.member.permissions.has(PermissionFlagsBits.KickMembers)) {
            return interaction.reply({ content: 'You do not have permission to use this command.', flags: MessageFlags.Ephemeral });
        }

        const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
        if (!member) {
            return interaction.reply({ content: 'User not found in the server.', flags: MessageFlags.Ephemeral });
        }

        // kickable only checks the bot's role, so also stop moderators kicking someone at or above their own.
        if (interaction.user.id !== interaction.guild.ownerId &&
            member.roles.highest.comparePositionTo(interaction.member.roles.highest) >= 0) {
            return interaction.reply({ content: 'You cannot kick someone whose highest role is equal to or above yours.', flags: MessageFlags.Ephemeral });
        }

        if (!member.kickable) {
            return interaction.reply({ content: 'I cannot kick this user. They may have higher permissions than me.', flags: MessageFlags.Ephemeral });
        }

        try {
            await member.kick(reason);
            await interaction.reply({ content: `Successfully kicked ${targetUser.tag} from the server.\nReason: ${reason}` });
        }catch (error) {
            console.error(`Failed to kick user: ${error}`);
            return interaction.reply({ content: 'There was an error trying to kick this user.', flags: MessageFlags.Ephemeral });
        }
    }
}