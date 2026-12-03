require("dotenv").config();
const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits
} = require("discord.js");
const fs = require("fs");

const token = process.env.DISCORD_TOKEN;
if (!token || token === "COLE_SEU_TOKEN_AQUI") {
  console.error("Configure DISCORD_TOKEN no arquivo .env antes de iniciar.");
  process.exit(1);
}

const DATA_FILE = "./data.json";
let data = {};
try {
  if (fs.existsSync(DATA_FILE)) data = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
} catch (err) {
  console.error("Não foi possível ler data.json:", err);
}
function saveData() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}
function keyFor(guildId) { return guildId; }

function makeEmbed(guildId) {
  const state = data[keyFor(guildId)] || { members: [] };
  const names = state.members.map((m, i) => `**${i + 1}.** ${m.name}`).join("\n");
  return new EmbedBuilder()
    .setColor(0x1769aa)
    .setTitle("🔵⚪ DIRETORIA — LISTA DE PARTICIPANTES")
    .setDescription(
      "Clique em **ENTRAR NA LISTA** para participar ou em **SAIR DA LISTA** para remover seu nome.\n\n" +
      `**Participantes (${state.members.length}):**\n` +
      (names || "_Ninguém entrou na lista ainda._")
    )
    .setFooter({ text: "TFC • Bruta pra ir, Bruta pra apoiar." });
}
function makeButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("diretoria_join").setLabel("ENTRAR NA LISTA").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("diretoria_leave").setLabel("SAIR DA LISTA").setStyle(ButtonStyle.Secondary)
  );
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once("ready", async () => {
  console.log(`DIRETORIA online como ${client.user.tag}`);
  try {
    const command = new SlashCommandBuilder()
      .setName("painel")
      .setDescription("Publica o painel de entrada na lista.")
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild);
    await client.application.commands.set([command]);
    console.log("Comando /painel registrado.");
  } catch (err) {
    console.error("Erro ao registrar /painel:", err);
  }
});

client.on("interactionCreate", async (interaction) => {
  if (interaction.isChatInputCommand() && interaction.commandName === "painel") {
    if (!interaction.guild) return interaction.reply({ content: "Use este comando dentro de um servidor.", ephemeral: true });
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({ content: "Somente a equipe autorizada pode publicar o painel.", ephemeral: true });
    }
    const guildId = interaction.guild.id;
    data[keyFor(guildId)] = data[keyFor(guildId)] || { members: [] };
    const message = await interaction.channel.send({ embeds: [makeEmbed(guildId)], components: [makeButtons()] });
    data[keyFor(guildId)].panelMessageId = message.id;
    data[keyFor(guildId)].channelId = interaction.channelId;
    saveData();
    return interaction.reply({ content: "Painel da DIRETORIA publicado! 🔵⚪", ephemeral: true });
  }

  if (interaction.isButton()) {
    if (!["diretoria_join", "diretoria_leave"].includes(interaction.customId)) return;
    if (!interaction.guild) return interaction.reply({ content: "Este botão só funciona dentro de um servidor.", ephemeral: true });

    const guildId = interaction.guild.id;
    const state = data[keyFor(guildId)];
    if (!state || state.panelMessageId !== interaction.message.id) {
      return interaction.reply({ content: "Este painel não está mais ativo. Peça à equipe para publicar outro com /painel.", ephemeral: true });
    }
    state.members = state.members || [];
    const userId = interaction.user.id;
    const index = state.members.findIndex((m) => m.id === userId);

    if (interaction.customId === "diretoria_join") {
      if (index === -1) {
        state.members.push({
          id: userId,
          name: interaction.member?.displayName || interaction.user.globalName || interaction.user.username
        });
      }
    } else if (index !== -1) {
      state.members.splice(index, 1);
    }

    saveData();
    await interaction.update({ embeds: [makeEmbed(guildId)], components: [makeButtons()] });
  }
});

client.login(token);
