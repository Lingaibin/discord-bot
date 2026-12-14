const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require("discord.js");
const ollama = require("../ollama");
const chatMemory = require("../memory");

module.exports = {
  category: 'ai',
  usage: '/chat <message>',
  permissions: 'None',

  data: new SlashCommandBuilder()
    .setName("chat")
    .setDescription("Talk with local AI")
    .addStringOption(option =>
      option.setName("message").setDescription("Your message").setRequired(true)
    ),

  async execute(interaction) {
    const message = interaction.options.getString("message");
    const channelId = interaction.channelId;

    await interaction.deferReply();

    // 1. Manage Memory
    if (!chatMemory.has(channelId)) {
      chatMemory.set(channelId, []);
    }
    const history = chatMemory.get(channelId);
    history.push({ role: "user", content: message });

    try {
      // 2. Get AI Response
      const response = await ollama.chat({
        model: process.env.OLLAMA_MODEL || "llama3",
        messages: history,
      });

      const reply = response.message.content || "No response generated.";
      history.push({ role: "assistant", content: reply });

      // Each call adds 2 messages, so trim to the last 10 rather than dropping just one.
      if (history.length > 10) history.splice(0, history.length - 10);

      // 3. Create the Reset Button
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('reset_chat_memory') // handled by handleButton below
          .setLabel('Clear Conversation')
          .setStyle(ButtonStyle.Danger)
          .setEmoji('🗑️')
      );

      // 4. Format the final text (Question + Answer)
      const fullResponse = `**${interaction.user.username} asked:** ${message}\n\n${reply}`;

      // 5. Send it
      await interaction.editReply({
        content: fullResponse.slice(0, 2000),
        components: [row]
      });

    } catch (error) {
      console.error(error);
      history.pop();
      await interaction.editReply("Error connecting to Ollama.");
    }
  },

  async handleButton(interaction) {
    if (interaction.customId !== 'reset_chat_memory') return false;

    if (chatMemory.delete(interaction.channelId)) {
      await interaction.reply(`🧹 Memory cleared by ${interaction.user.username}! I've forgotten previous messages in this channel.`);
    } else {
      await interaction.reply({ content: 'Memory is already empty.', flags: MessageFlags.Ephemeral });
    }

    return true;
  },
};