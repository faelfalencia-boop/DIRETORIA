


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
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  Events
} = require('discord.js');

const fs = require('fs');

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const LOGO_URL = process.env.LOGO_URL;

const DATA_FILE = './data.json';

let painel = {
  titulo: 'LISTA DE PARTICIPANTES',
  data: 'Não definida',
  horario: 'Não definido',
  vagas: 20,
  aviso: 'Compareça no horário!',
  participantes: []
};

function carregarDados() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      painel = {
        ...painel,
        ...JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))
      };
    }
  } catch (erro) {
    console.error('Erro ao carregar dados:', erro);
  }
}

function salvarDados() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(painel, null, 2));
}

function criarEmbed() {
  const participantes = painel.participantes.length
    ? painel.participantes.map((p, i) =>
        `### ${String(i + 1).padStart(2, '0')}  🦊 ${p.nome}`
      ).join('\n')
    : '_Ninguém entrou na lista ainda._';

  const embed = new EmbedBuilder()
    .setColor('#123B70')
    .setTitle('⚽ DIRETORIA | TFC')
    .setDescription(
      `## ${painel.titulo}\n\n` +
      `📅 **DATA:** ${painel.data}\n` +
      `🕒 **HORÁRIO:** ${painel.horario}\n` +
      `👥 **VAGAS:** ${painel.participantes.length}/${painel.vagas}\n\n` +
      `━━━━━━━━━━━━━━━━━━\n\n` +
      `## 🦊 PARTICIPANTES\n\n` +
      `${participantes}\n\n` +
      `━━━━━━━━━━━━━━━━━━\n\n` +
      `📢 **AVISO:** ${painel.aviso}`
    )
    .setFooter({ text: 'DIRETORIA • Organização TFC' })
    .setTimestamp();

  if (LOGO_URL) {
    embed.setThumbnail(LOGO_URL);
  }

  return embed;
}

function criarBotoes() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('entrar_lista')
      .setLabel('ENTRAR NA LISTA')
      .setEmoji('⚽')
      .setStyle(ButtonStyle.Success),

    new ButtonBuilder()
      .setCustomId('sair_lista')
      .setLabel('SAIR DA LISTA')
      .setEmoji('↩️')
      .setStyle(ButtonStyle.Danger)
  );
}

async function atualizarPainel(interaction) {
  const mensagem = interaction.message;

  await mensagem.edit({
    embeds: [criarEmbed()],
    components: [criarBotoes()]
  });
}

const comandos = [
  new SlashCommandBuilder()
    .setName('painel')
    .setDescription('Criar um novo painel da diretoria')
].map(comando => comando.toJSON());

client.once(Events.ClientReady, async () => {
  console.log(`${client.user.tag} está online!`);

  carregarDados();

  if (CLIENT_ID) {
    try {
      const rest = new REST({ version: '10' }).setToken(TOKEN);

      await rest.put(
        Routes.applicationCommands(CLIENT_ID),
        { body: comandos }
      );

      console.log('Comando /painel registrado!');
    } catch (erro) {
      console.error('Erro ao registrar comando:', erro);
    }
  }
});

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName === 'painel') {
        const modal = new ModalBuilder()
          .setCustomId('criar_painel')
          .setTitle('Criar painel da diretoria');

        const titulo = new TextInputBuilder()
          .setCustomId('titulo')
          .setLabel('Nome da lista')
          .setStyle(TextInputStyle.Short)
          .setValue(painel.titulo)
          .setRequired(true);

        const data = new TextInputBuilder()
          .setCustomId('data')
          .setLabel('Data')
          .setStyle(TextInputStyle.Short)
          .setPlaceholder('Ex: 05/12/2026')
          .setRequired(true);

        const horario = new TextInputBuilder()
          .setCustomId('horario')
          .setLabel('Horário')
          .setStyle(TextInputStyle.Short)
          .setPlaceholder('Ex: 19:30')
          .setRequired(true);

        const vagas = new TextInputBuilder()
          .setCustomId('vagas')
          .setLabel('Quantidade de vagas')
          .setStyle(TextInputStyle.Short)
          .setPlaceholder('Ex: 20')
          .setRequired(true);

        const aviso = new TextInputBuilder()
          .setCustomId('aviso')
          .setLabel('Aviso para os participantes')
          .setStyle(TextInputStyle.Paragraph)
          .setPlaceholder('Escreva um aviso...')
          .setRequired(false);

        modal.addComponents(
          new ActionRowBuilder().addComponents(titulo),
          new ActionRowBuilder().addComponents(data),
          new ActionRowBuilder().addComponents(horario),
          new ActionRowBuilder().addComponents(vagas),
          new ActionRowBuilder().addComponents(aviso)
        );

        await interaction.showModal(modal);
      }
    }

    if (interaction.isModalSubmit()) {
      if (interaction.customId === 'criar_painel') {
        const quantidade = Number(
          interaction.fields.getTextInputValue('vagas')
        );

        if (!Number.isInteger(quantidade) || quantidade < 1) {
          return interaction.reply({
            content: 'Informe uma quantidade de vagas válida.',
            ephemeral: true
          });
        }

        painel.titulo = interaction.fields.getTextInputValue('titulo');
        painel.data = interaction.fields.getTextInputValue('data');
        painel.horario = interaction.fields.getTextInputValue('horario');
        painel.vagas = quantidade;
        painel.aviso =
          interaction.fields.getTextInputValue('aviso') ||
          'Compareça no horário!';
        painel.participantes = [];

        salvarDados();

        await interaction.reply({
          embeds: [criarEmbed()],
          components: [criarBotoes()]
        });
      }
    }

    if (interaction.isButton()) {
      if (interaction.customId === 'entrar_lista') {
        if (painel.participantes.some(p => p.id === interaction.user.id)) {
          return interaction.reply({
            content: 'Você já está na lista!',
            ephemeral: true
          });
        }

        if (painel.participantes.length >= painel.vagas) {
          return interaction.reply({
            content: 'A lista está cheia!',
            ephemeral: true
          });
        }

        painel.participantes.push({
          id: interaction.user.id,
          nome: interaction.user.username
        });

        salvarDados();
        await atualizarPainel(interaction);

        await interaction.reply({
          content: '⚽ Você entrou na lista!',
          ephemeral: true
        });
      }

      if (interaction.customId === 'sair_lista') {
        const posicao = painel.participantes.findIndex(
          p => p.id === interaction.user.id
        );

        if (posicao === -1) {
          return interaction.reply({
            content: 'Você não está na lista!',
            ephemeral: true
          });
        }

        painel.participantes.splice(posicao, 1);

        salvarDados();
        await atualizarPainel(interaction);

        await interaction.reply({
          content: 'Você saiu da lista!',
          ephemeral: true
        });
      }
    }
  } catch (erro) {
    console.error('Erro na interação:', erro);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: 'Ocorreu um erro. Tente novamente.',
        ephemeral: true
      }).catch(() => {});
    }
  }
});

if (!TOKEN) {
  console.error('DISCORD_TOKEN não foi configurado!');
  process.exit(1);
}

client.login(TOKEN);

