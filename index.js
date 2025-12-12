require('dotenv').config();
const { 
  Client, 
  GatewayIntentBits, 
  PermissionsBitField, 
  EmbedBuilder, 
  ActionRowBuilder, 
  ButtonBuilder, 
  ButtonStyle,
  StringSelectMenuBuilder
} = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const supportRoleName = 'Ticket Support';
const logChannelName = '𝘛𝘪𝘤𝘬𝘦𝘵・𝘓𝘰𝘨';
const claimRoles = ['Team', 'Studio CEO.', 'Studio Founder.'];

const ticketTranscripts = new Map();
const pendingClaims = new Map();
const disabledButtons = new Map();

function getTicketButtons(channelId) {
  const disabled = disabledButtons.get(channelId) || {};
  
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('close_ticket')
      .setLabel('اغلاق')
      .setEmoji('🔒')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId('claim_ticket')
      .setLabel('استلام')
      .setEmoji('✖')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(disabled.claim || false),
    new ButtonBuilder()
      .setCustomId('call_owner')
      .setLabel('استدعاء الاونر')
      .setEmoji('📢')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled.owner || false),
    new ButtonBuilder()
      .setCustomId('call_support')
      .setLabel('استدعاء السبورت')
      .setEmoji('🔔')
      .setStyle(ButtonStyle.Success)
      .setDisabled(disabled.support || false),
    new ButtonBuilder()
      .setCustomId('call_admin')
      .setLabel('استدعاء الاداري')
      .setEmoji('👤')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(disabled.admin || false)
  );
  
  return [row];
}

client.once('ready', () => {
  console.log(`${client.user.tag} جاهز للعمل!`);
});

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;

  const args = message.content.split(' ');
  const command = args.shift().toLowerCase();

  if (command === '!ticketpanel') {
    const embed = new EmbedBuilder()
      .setTitle('🎫 Ticket System')
      .setDescription(
        'اضغط على الزر لفتح تذكرة.\n\n' +
        '**تعليمات:**\n' +
        '- سيتم الرد عليك خلال 24 ساعة.\n' +
        '- يسمح بمنشن واحد للدعم فقط.\n' +
        '- برجاء الالتزام بالأدب مع فريق الدعم.'
      )
      .setColor('Blue');

    const button = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('open_ticket_menu')
        .setLabel('Open Ticket 🎫')
        .setStyle(ButtonStyle.Primary)
    );

    await message.channel.send({ embeds: [embed], components: [button] });
    message.delete().catch(() => {});
  }
});

client.on('interactionCreate', async (interaction) => {
  if (interaction.isButton() && interaction.customId === 'open_ticket_menu') {
    const selectMenu = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('ticket_category')
        .setPlaceholder('اختر نوع التذكرة...')
        .addOptions([
          { label: 'الدعم الفني', value: 'support', emoji: '🔧' },
          { label: 'اقتراح / سؤال', value: 'suggestion', emoji: '💡' },
          { label: 'شكوى', value: 'complaint', emoji: '📝' }
        ])
    );

    return interaction.reply({ 
      content: 'اختر نوع التذكرة:', 
      components: [selectMenu], 
      flags: 64 
    });
  }

  if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_category') {
    const categoryNames = {
      support: 'الدعم الفني',
      suggestion: 'اقتراح / سؤال',
      complaint: 'شكوى'
    };

    const categoryName = categoryNames[interaction.values[0]];

    await interaction.guild.channels.fetch();

    const existingChannel = interaction.guild.channels.cache.find(
      c => c.name === `ticket-${interaction.user.id}`
    );

    if (existingChannel) {
      return interaction.reply({ content: '❌ لديك تذكرة مفتوحة بالفعل!', flags: 64 });
    }

    const supportRole = interaction.guild.roles.cache.find(r => r.name === supportRoleName);

    const permissionOverwrites = [
      {
        id: interaction.guild.id,
        deny: [PermissionsBitField.Flags.ViewChannel],
      },
      {
        id: interaction.user.id,
        allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages],
      }
    ];

    if (supportRole) {
      permissionOverwrites.push({
        id: supportRole.id,
        allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages],
      });
    }

    for (const roleName of claimRoles) {
      const role = interaction.guild.roles.cache.find(r => r.name === roleName);
      if (role) {
        permissionOverwrites.push({
          id: role.id,
          allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages],
        });
      }
    }

    const channel = await interaction.guild.channels.create({
      name: `ticket-${interaction.user.id}`,
      type: 0,
      permissionOverwrites
    });

    const embed = new EmbedBuilder()
      .setTitle(`🎫 ${categoryName}`)
      .setDescription(
        `مرحباً ${interaction.user} 👋\n\n` +
        `انتظر حتى يستلم أحد الإداريين التذكرة.`
      )
      .setColor('Blue')
      .setFooter({ text: `Laa'ibeen Studios's Tickets • ${new Date().toLocaleString('ar-EG')}` });

    await channel.send({ embeds: [embed], components: getTicketButtons(channel.id) });
    await channel.send(`${interaction.user} ${supportRole ? `<@&${supportRole.id}>` : ''}`);

    return interaction.reply({ content: `🎟️ تم عمل تذكرتك: ${channel}`, flags: 64 });
  }

  if (interaction.isButton() && interaction.customId === 'claim_ticket') {
    const hasClaimRole = interaction.member.roles.cache.some(r => claimRoles.includes(r.name));
    
    if (!hasClaimRole) {
      return interaction.reply({ content: '❌ لا يمكنك الاستلام لانك لست اداري', flags: 64 });
    }

    const disabled = disabledButtons.get(interaction.channel.id) || {};
    disabled.claim = true;
    disabledButtons.set(interaction.channel.id, disabled);

    await interaction.message.edit({ components: getTicketButtons(interaction.channel.id) });

    const userId = interaction.channel.name.replace('ticket-', '');
    
    const claimEmbed = new EmbedBuilder()
      .setDescription(`يريد **${interaction.user.tag}** استلام التذكرة..`)
      .setColor('Yellow');

    const claimButtons = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`accept_claim_${interaction.user.id}`)
        .setLabel('قبول الاداري')
        .setEmoji('✅')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`reject_claim_${interaction.user.id}`)
        .setLabel('رفض')
        .setEmoji('❌')
        .setStyle(ButtonStyle.Danger)
    );

    const claimMsg = await interaction.channel.send({ 
      content: `<@${userId}>`,
      embeds: [claimEmbed], 
      components: [claimButtons] 
    });

    pendingClaims.set(`${interaction.channel.id}-${interaction.user.id}`, {
      messageId: claimMsg.id,
      adminId: interaction.user.id,
      odor: userId,
      userId: userId
    });

    return interaction.reply({ content: '✅ تم إرسال طلب الاستلام للعضو.', flags: 64 });
  }

  if (interaction.isButton() && interaction.customId.startsWith('accept_claim_')) {
    const adminId = interaction.customId.replace('accept_claim_', '');
    const claimData = pendingClaims.get(`${interaction.channel.id}-${adminId}`);

    if (!claimData) {
      return interaction.reply({ content: '❌ انتهت صلاحية الطلب!', flags: 64 });
    }

    if (interaction.user.id !== claimData.userId) {
      return interaction.reply({ content: '❌ فقط صاحب التذكرة يمكنه القبول!', flags: 64 });
    }

    await interaction.message.delete().catch(() => {});

    for (const roleName of claimRoles) {
      const role = interaction.guild.roles.cache.find(r => r.name === roleName);
      if (role) {
        await interaction.channel.permissionOverwrites.edit(role.id, {
          ViewChannel: true,
          SendMessages: false
        }).catch(() => {});
      }
    }

    await interaction.channel.permissionOverwrites.edit(adminId, {
      ViewChannel: true,
      SendMessages: true
    });

    try {
      const admin = await interaction.guild.members.fetch(adminId);
      await admin.send('تم قبولك من العضو, الان يمكنك التحدث معه ومساعدته.').catch(() => {});
    } catch (e) {}

    pendingClaims.delete(`${interaction.channel.id}-${adminId}`);

    return interaction.reply({ content: '✅ تم قبول الإداري!', flags: 64 });
  }

  if (interaction.isButton() && interaction.customId.startsWith('reject_claim_')) {
    const adminId = interaction.customId.replace('reject_claim_', '');
    const claimData = pendingClaims.get(`${interaction.channel.id}-${adminId}`);

    if (!claimData) {
      return interaction.reply({ content: '❌ انتهت صلاحية الطلب!', flags: 64 });
    }

    if (interaction.user.id !== claimData.userId) {
      return interaction.reply({ content: '❌ فقط صاحب التذكرة يمكنه الرفض!', flags: 64 });
    }

    await interaction.message.delete().catch(() => {});

    await interaction.channel.permissionOverwrites.edit(adminId, {
      ViewChannel: true,
      SendMessages: false
    });

    try {
      const admin = await interaction.guild.members.fetch(adminId);
      await admin.send('تم رفضك من العضو.').catch(() => {});
    } catch (e) {}

    pendingClaims.delete(`${interaction.channel.id}-${adminId}`);

    return interaction.reply({ content: '✅ تم رفض الإداري.', flags: 64 });
  }

  if (interaction.isButton() && interaction.customId === 'call_owner') {
    const disabled = disabledButtons.get(interaction.channel.id) || {};
    disabled.owner = true;
    disabledButtons.set(interaction.channel.id, disabled);

    const ownerRole = interaction.guild.roles.cache.find(r => r.name === 'Studio Founder.');
    if (ownerRole) {
      await interaction.channel.send(`📢 استدعاء الاونر: <@&${ownerRole.id}>`);
    }

    await interaction.message.edit({ components: getTicketButtons(interaction.channel.id) });
    return interaction.reply({ content: '✅ تم استدعاء الاونر.', flags: 64 });
  }

  if (interaction.isButton() && interaction.customId === 'call_support') {
    const disabled = disabledButtons.get(interaction.channel.id) || {};
    disabled.support = true;
    disabledButtons.set(interaction.channel.id, disabled);

    const supportRole = interaction.guild.roles.cache.find(r => r.name === supportRoleName);
    if (supportRole) {
      await interaction.channel.send(`🔔 استدعاء السبورت: <@&${supportRole.id}>`);
    }

    await interaction.message.edit({ components: getTicketButtons(interaction.channel.id) });
    return interaction.reply({ content: '✅ تم استدعاء السبورت.', flags: 64 });
  }

  if (interaction.isButton() && interaction.customId === 'call_admin') {
    const disabled = disabledButtons.get(interaction.channel.id) || {};
    disabled.admin = true;
    disabledButtons.set(interaction.channel.id, disabled);

    const adminRole = interaction.guild.roles.cache.find(r => r.name === 'Team');
    if (adminRole) {
      await interaction.channel.send(`👤 استدعاء الاداري: <@&${adminRole.id}>`);
    }

    await interaction.message.edit({ components: getTicketButtons(interaction.channel.id) });
    return interaction.reply({ content: '✅ تم استدعاء الاداري.', flags: 64 });
  }

  if (interaction.isButton() && interaction.customId === 'close_ticket') {
    if (!interaction.channel.name.startsWith('ticket-')) {
      return interaction.reply({ content: '❌ هذه ليست قناة تذكرة!', flags: 64 });
    }

    await interaction.reply({ content: '🔒 جاري حفظ المحادثة وإغلاق التذكرة...' });

    const userId = interaction.channel.name.replace('ticket-', '');
    const messages = await interaction.channel.messages.fetch({ limit: 100 });
    
    const transcript = messages
      .reverse()
      .filter(m => !m.author.bot || m.embeds.length > 0)
      .map(m => {
        const time = m.createdAt.toLocaleString('ar-EG');
        if (m.embeds.length > 0 && m.author.bot) {
          return `[${time}] 📋 ${m.embeds[0].title || 'Embed'}`;
        }
        return `[${time}] ${m.author.tag}: ${m.content}`;
      })
      .join('\n');

    const transcriptId = `${interaction.guild.id}-${userId}-${Date.now()}`;
    ticketTranscripts.set(transcriptId, {
      userId: userId,
      guildId: interaction.guild.id,
      channelName: interaction.channel.name,
      transcript: transcript,
      closedBy: interaction.user.tag,
      closedAt: new Date().toLocaleString('ar-EG')
    });

    const logChannel = interaction.guild.channels.cache.find(c => c.name === logChannelName);

    if (logChannel) {
      const logEmbed = new EmbedBuilder()
        .setTitle('📋 Ticket Closed')
        .setDescription(`تم إغلاق تذكرة`)
        .addFields(
          { name: 'المستخدم', value: `<@${userId}>`, inline: true },
          { name: 'أُغلقت بواسطة', value: interaction.user.tag, inline: true },
          { name: 'وقت الإغلاق', value: new Date().toLocaleString('ar-EG'), inline: true }
        )
        .setColor('Red');

      const reopenButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`reopen_ticket_${transcriptId}`)
          .setLabel('فتح 🔓')
          .setStyle(ButtonStyle.Success)
      );

      await logChannel.send({ embeds: [logEmbed], components: [reopenButton] });
    }

    disabledButtons.delete(interaction.channel.id);

    const channelToDelete = interaction.channel;
    setTimeout(() => {
      if (channelToDelete) {
        channelToDelete.delete().catch(console.error);
      }
    }, 2000);
  }

  if (interaction.isButton() && interaction.customId.startsWith('reopen_ticket_')) {
    const transcriptId = interaction.customId.replace('reopen_ticket_', '');
    const ticketData = ticketTranscripts.get(transcriptId);

    if (!ticketData) {
      return interaction.reply({ content: '❌ لم يتم العثور على بيانات التذكرة!', flags: 64 });
    }

    await interaction.guild.channels.fetch();

    const existingChannel = interaction.guild.channels.cache.find(
      c => c.name === `ticket-${ticketData.userId}`
    );

    if (existingChannel) {
      return interaction.reply({ content: `❌ التذكرة مفتوحة بالفعل: ${existingChannel}`, flags: 64 });
    }

    const supportRole = interaction.guild.roles.cache.find(r => r.name === supportRoleName);

    const permissionOverwrites = [
      {
        id: interaction.guild.id,
        deny: [PermissionsBitField.Flags.ViewChannel],
      },
      {
        id: ticketData.userId,
        allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages],
      }
    ];

    if (supportRole) {
      permissionOverwrites.push({
        id: supportRole.id,
        allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages],
      });
    }

    const channel = await interaction.guild.channels.create({
      name: `ticket-${ticketData.userId}`,
      type: 0,
      permissionOverwrites
    });

    const transcriptEmbed = new EmbedBuilder()
      .setTitle('📜 المحادثة السابقة')
      .setDescription(ticketData.transcript.substring(0, 4000) || 'لا توجد رسائل')
      .setColor('Yellow');

    await channel.send({ embeds: [transcriptEmbed] });
    await channel.send({ content: '🔓 تم إعادة فتح التذكرة!', components: getTicketButtons(channel.id) });
    await channel.send(`<@${ticketData.userId}> ${supportRole ? `<@&${supportRole.id}>` : ''}`);

    await interaction.reply({ content: `✅ تم إعادة فتح التذكرة: ${channel}`, flags: 64 });

    ticketTranscripts.delete(transcriptId);
  }
});

client.login(process.env.TOKEN);
