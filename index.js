
require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder
} = require("discord.js");

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const token = process.env.DISCORD_TOKEN;

const command = new SlashCommandBuilder()
  .setName("painel")
  .setDescription("Criar uma listagem personalizada")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild);

client.once("ready", async () => {
  console.log(`DIRETORIA online como ${client.user.tag}`);

  await client.application.commands.set([command]);
  console.log("Comando /painel registrado!");
});

client.on("interactionCreate", async interaction => {

  if (interaction.isChatInputCommand() && interaction.commandName === "painel") {

    const modal = new ModalBuilder()
      .setCustomId("criar_painel")
      .setTitle("Personalizar listagem");

    const titulo = new TextInputBuilder()
      .setCustomId("titulo")
      .setLabel("Título da listagem")
      .setPlaceholder("PISTA TBR !!")
      .setStyle(TextInputStyle.Short)
      .setRequired(true);

    const dia = new TextInputBuilder()
      .setCustomId("dia")
      .setLabel("Dia")
      .setPlaceholder("DIA 28 SEXTA")
      .setStyle(TextInputStyle.Short)
      .setRequired(true);

    const horario = new TextInputBuilder()
      .setCustomId("horario")
      .setLabel("Horário")
      .setPlaceholder("20:30")
      .setStyle(TextInputStyle.Short)
      .setRequired(true);

    const vagas = new TextInputBuilder()
      .setCustomId("vagas")
      .setLabel("Quantidade de vagas (1 a 50)")
      .setPlaceholder("20")
      .setStyle(TextInputStyle.Short)
      .setRequired(true);

    const final = new TextInputBuilder()
      .setCustomId("final")
      .setLabel("Mensagem final")
      .setPlaceholder("Reaja se você vai estar presente!")
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true);

    modal.addComponents(
      new ActionRowBuilder().addComponents(titulo),
      new ActionRowBuilder().addComponents(dia),
      new ActionRowBuilder().addComponents(horario),
      new ActionRowBuilder().addComponents(vagas),
      new ActionRowBuilder().addComponents(final)
    );

    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId === "criar_painel") {

    const titulo = interaction.fields.getTextInputValue("titulo");
    const dia = interaction.fields.getTextInputValue("dia");
    const horario = interaction.fields.getTextInputValue("horario");
    const vagas = Number(interaction.fields.getTextInputValue("vagas"));
    const mensagemFinal = interaction.fields.getTextInputValue("final");

    if (!Number.isInteger(vagas) || vagas < 1 || vagas > 50) {
      return interaction.reply({
        content: "Escolha entre 1 e 50 vagas.",
        ephemeral: true
      });
    }

    const lista = Array.from(
      { length: vagas },
      (_, i) => `${i + 1} -`
    ).join("\n");

    const embed = new EmbedBuilder()
      .setColor(0x1769aa)
      .setDescription(
        `『 **LISTAGEM ${titulo}** 』\n\n` +
        `-# Dia: ${dia}\n` +
        `-# Horário: ${horario}\n\n` +
        `**${lista}**\n\n` +
        `-# ${mensagemFinal}`
      );

    const botoes = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("editar_painel")
        .setLabel("EDITAR")
        .setStyle(ButtonStyle.Primary)
    );

    await interaction.reply({
      embeds: [embed],
      components: [botoes]
    });
  }

  if (interaction.isButton() && interaction.customId === "editar_painel") {
    return interaction.reply({
      content: "Para criar outra listagem personalizada, use /painel novamente.",
      ephemeral: true
    });
  }

});

client.login(token);

