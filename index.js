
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
  RoleSelectMenuBuilder,
  PermissionFlagsBits,
  Events
} = require('discord.js');

const fs = require('fs');

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const LOGO_URL = process.env.LOGO_URL;

// Emoji personalizado da TFC, opcional.
// Exemplo: <:TFC:123456789012345678>
const TFC_EMOJI = process.env.TFC_EMOJI || '🦊';

const DATA_FILE = './data.json';

let painel = {
  titulo: 'LISTA DE PARTICIPANTES',
  data: 'Não definida',
  horario: 'Não definido',
  vagas: 20,
  aviso: 'Compareça no horário!',
  participantes: [],
  cargosPermitidos: [],
  historico: []
};

// ===============================
// CARREGAR E SALVAR DADOS
// ===============================

function carregarDados() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const dados = JSON.parse(
        fs.readFileSync(DATA_FILE, 'utf8')
      );

      painel = {
        ...painel,
        ...dados
      };
    }

    if (!Array.isArray(painel.participantes)) {
      painel.participantes = [];
    }

    if (!Array.isArray(painel.cargosPermitidos)) {
      painel.cargosPermitidos = [];
    }

    if (!Array.isArray(painel.historico)) {
      painel.historico = [];
    }

    // Compatibilidade com participantes antigos
    painel.participantes.forEach((p, i) => {
      if (!Number.isInteger(p.numero)) {
        p.numero = i + 1;
      }
    });

  } catch (erro) {
    console.error('Erro ao carregar dados:', erro);
  }
}

function salvarDados() {
  fs.writeFileSync(
    DATA_FILE,
    JSON.stringify(painel, null, 2)
  );
}

// ===============================
// PERMISSÕES
// ===============================

function ehAdministrador(interaction) {
  return interaction.memberPermissions?.has(
    PermissionFlagsBits.Administrator
  ) ?? false;
}

function temCargoAutorizado(interaction) {
  const cargos = interaction.member?.roles;

  if (Array.isArray(cargos)) {
    return painel.cargosPermitidos.some(id =>
      cargos.includes(id)
    );
  }

  if (cargos?.cache) {
    return painel.cargosPermitidos.some(id =>
      cargos.cache.has(id)
    );
  }

  return false;
}

function podeCriarPainel(interaction) {
  return (
    ehAdministrador(interaction) ||
    temCargoAutorizado(interaction)
  );
}

// ===============================
// NUMERAÇÃO AUTOMÁTICA
// ===============================

function proximoNumeroDisponivel() {
  const ocupados = new Set(
    painel.participantes.map(p => p.numero)
  );

  for (let numero = 1; numero <= painel.vagas; numero++) {
    if (!ocupados.has(numero)) {
      return numero;
    }
  }

  return null;
}

// ===============================
// HISTÓRICO
// ===============================

function registrarHistorico(acao, nome, numero, usuarioId) {
  painel.historico.push({
    acao,
    nome,
    numero,
    usuarioId,
    data: new Date().toISOString()
  });

  // Mantém os últimos 50 registros
  if (painel.historico.length > 50) {
    painel.historico.shift();
  }
}

// ===============================
// EMBED DO PAINEL
// ===============================

function criarEmbed() {
  const embed = new EmbedBuilder()
    .setColor('#123B70')
    .setTitle('⚽ DIRETORIA | TFC')
    .setDescription(
      `## ${painel.titulo}\n` +
      '━━━━━━━━━━━━━━━━━━'
    )
    .addFields(
      {
        name: '📅 DATA',
        value: painel.data,
        inline: true
      },
      {
        name: '🕒 HORÁRIO',
        value: painel.horario,
        inline: true
      },
      {
        name: '👥 VAGAS',
        value: `${painel.participantes.length}/${painel.vagas}`,
        inline: true
      }
    );

  const participantes = [...painel.participantes]
    .sort((a, b) => a.numero - b.numero);

  if (participantes.length === 0) {
    embed.addFields({
      name: '🐺 PARTICIPANTES',
      value: '_Ninguém entrou na lista ainda._'
    });
  } else {
    const linhas = participantes.map(p =>
      `${TFC_EMOJI} **${String(p.numero).padStart(2, '0')}** — ${p.nome}`
    );

    // Divide a lista em campos menores
    for (let i = 0; i < linhas.length; i += 15) {
      const grupo = linhas.slice(i, i + 15);

      embed.addFields({
        name: i === 0 ? '🐺 PARTICIPANTES' : 'PARTICIPANTES',
        value: grupo.join('\n')
      });
    }
  }

  const historico = painel.historico.slice(-8);

  if (historico.length) {
    const registros = historico.map(h => {
      const simbolo = h.acao === 'ENTROU' ? '➕' : '➖';

      return `${simbolo} **${h.nome}** — Nº ${h.numero}`;
    });

    embed.addFields({
      name: '📋 ÚLTIMAS ALTERAÇÕES',
      value: registros.join('\n')
    });
  }

  embed.addFields({
    name: '📢 AVISO',
    value: painel.aviso || 'Nenhum aviso.'
  });

  embed.setFooter({
    text: 'DIRETORIA • Organização TFC'
  });

  embed.setTimestamp();

  if (LOGO_URL) {
    embed.setThumbnail(LOGO_URL);
  }

  return embed;
}

// ===============================
// BOTÕES
// ===============================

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
      .setStyle(ButtonStyle.Danger),

    new ButtonBuilder()
      .setCustomId('configurar_permissoes')
      .setLabel('PERMISSÕES')
      .setEmoji('⚙️')
      .setStyle(ButtonStyle.Secondary)
  );
}

async function atualizarPainel(interaction) {
  await interaction.message.edit({
    embeds: [criarEmbed()],
    components: [criarBotoes()]
  });
}

// ===============================
// COMANDO
// ===============================

const comandos = [
  new SlashCommandBuilder()
    .setName('painel')
    .setDescription('Criar um novo painel da diretoria')
    .setDMPermission(false)
].map(comando => comando.toJSON());

// ===============================
// BOT ONLINE
// ===============================

client.once(Events.ClientReady, async () => {
  console.log(`${client.user.tag} está online!`);

  carregarDados();

  if (CLIENT_ID) {
    try {
      const rest = new REST({ version: '10' })
        .setToken(TOKEN);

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

// ===============================
// INTERAÇÕES
// ===============================

client.on(Events.InteractionCreate, async interaction => {
  try {

    // ---------------------------
    // COMANDO /PAINEL
    // ---------------------------

    if (interaction.isChatInputCommand()) {
      if (interaction.commandName === 'painel') {

        if (!podeCriarPainel(interaction)) {
          return interaction.reply({
            content: '⛔ Você não tem permissão para usar este comando.',
            ephemeral: true
          });
        }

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
          .setLabel('Quantidade de números (1 a 50)')
          .setStyle(TextInputStyle.Short)
          .setPlaceholder('Ex: 30')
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

    // ---------------------------
    // ENVIO DO FORMULÁRIO
    // ---------------------------

    if (interaction.isModalSubmit()) {
      if (interaction.customId === 'criar_painel') {

        if (!podeCriarPainel(interaction)) {
          return interaction.reply({
            content: '⛔ Você não tem permissão.',
            ephemeral: true
          });
        }

        const quantidade = Number(
          interaction.fields.getTextInputValue('vagas')
        );

        if (
          !Number.isInteger(quantidade) ||
          quantidade < 1 ||
          quantidade > 50
        ) {
          return interaction.reply({
            content: 'Informe uma quantidade entre 1 e 50.',
            ephemeral: true
          });
        }

        painel.titulo =
          interaction.fields.getTextInputValue('titulo');

        painel.data =
          interaction.fields.getTextInputValue('data');

        painel.horario =
          interaction.fields.getTextInputValue('horario');

        painel.vagas = quantidade;

        painel.aviso =
          interaction.fields.getTextInputValue('aviso') ||
          'Compareça no horário!';

        painel.participantes = [];
        painel.historico = [];

        salvarDados();

        await interaction.reply({
          embeds: [criarEmbed()],
          components: [criarBotoes()]
        });
      }
    }

    // ---------------------------
    // BOTÕES
    // ---------------------------

    if (interaction.isButton()) {

      // CONFIGURAR PERMISSÕES

      if (interaction.customId === 'configurar_permissoes') {

        if (!ehAdministrador(interaction)) {
          return interaction.reply({
            content: '⛔ Somente administradores podem configurar os cargos.',
            ephemeral: true
          });
        }

        const seletor = new RoleSelectMenuBuilder()
          .setCustomId('selecionar_cargos')
          .setPlaceholder('Escolha os cargos autorizados')
          .setMinValues(0)
          .setMaxValues(25);

        const linha = new ActionRowBuilder()
          .addComponents(seletor);

        return interaction.reply({
          content:
            '⚙️ **CONFIGURAÇÃO DE PERMISSÕES**\n\n' +
            'Selecione os cargos que poderão utilizar o comando `/painel`.\n\n' +
            'Somente administradores poderão alterar esta configuração.',
          components: [linha],
          ephemeral: true
        });
      }

      // ENTRAR NA LISTA

      if (interaction.customId === 'entrar_lista') {

        const jaEsta = painel.participantes.some(
          p => p.id === interaction.user.id
        );

        if (jaEsta) {
          return interaction.reply({
            content: '⚠️ Você já está na lista!',
            ephemeral: true
          });
        }

        const numero = proximoNumeroDisponivel();

        if (numero === null) {
          return interaction.reply({
            content: '❌ A lista está cheia!',
            ephemeral: true
          });
        }

        const nome =
          interaction.member?.nick ||
          interaction.member?.user?.globalName ||
          interaction.user.globalName ||
          interaction.user.username;

        painel.participantes.push({
          id: interaction.user.id,
          nome,
          numero
        });

        registrarHistorico(
          'ENTROU',
          nome,
          numero,
          interaction.user.id
        );

        salvarDados();

        await atualizarPainel(interaction);

        return interaction.reply({
          content: `⚽ Você entrou na lista! Seu número é **${numero}**.`,
          ephemeral: true
        });
      }

      // SAIR DA LISTA

      if (interaction.customId === 'sair_lista') {

        const posicao = painel.participantes.findIndex(
          p => p.id === interaction.user.id
        );

        if (posicao === -1) {
          return interaction.reply({
            content: '⚠️ Você não está na lista!',
            ephemeral: true
          });
        }

        const participante = painel.participantes[posicao];

        painel.participantes.splice(posicao, 1);

        registrarHistorico(
          'SAIU',
          participante.nome,
          participante.numero,
          interaction.user.id
        );

        salvarDados();

        await atualizarPainel(interaction);

        return interaction.reply({
          content: `↩️ Você saiu da lista. O número ${participante.numero} está disponível novamente!`,
          ephemeral: true
        });
      }
    }

    // ---------------------------
    // SELEÇÃO DE CARGOS
    // ---------------------------

    if (
      interaction.isRoleSelectMenu() &&
      interaction.customId === 'selecionar_cargos'
    ) {

      if (!ehAdministrador(interaction)) {
        return interaction.reply({
          content: '⛔ Somente administradores podem fazer isso.',
          ephemeral: true
        });
      }

      painel.cargosPermitidos = interaction.values;

      salvarDados();

      if (painel.cargosPermitidos.length === 0) {
        return interaction.update({
          content:
            '✅ Configuração salva! Nenhum cargo foi selecionado. Somente administradores poderão usar `/painel`.',
          components: []
        });
      }

      const lista = painel.cargosPermitidos
        .map(id => `<@&${id}>`)
        .join('\n');

      return interaction.update({
        content:
          '✅ **PERMISSÕES ATUALIZADAS!**\n\n' +
          'Os seguintes cargos podem utilizar `/painel`:\n' +
          lista +
          '\n\nAdministradores também continuam autorizados.',
        components: []
      });
    }

  } catch (erro) {
    console.error('Erro na interação:', erro);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: '❌ Ocorreu um erro. Tente novamente.',
        ephemeral: true
      }).catch(() => {});
    }
  }
});

// ===============================
// INICIAR BOT
// ===============================

if (!TOKEN) {
  console.error('DISCORD_TOKEN não foi configurado!');
  process.exit(1);
}

client.login(TOKEN);
