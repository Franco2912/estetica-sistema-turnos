'use strict';

const tableNames = async (queryInterface) => {
  const tables = await queryInterface.showAllTables();
  return tables.map(table => typeof table === 'string' ? table : table.tableName);
};

const addIndexIfMissing = async (queryInterface, table, fields, name, options = {}) => {
  const indexes = await queryInterface.showIndex(table);
  if (!indexes.some(index => index.name === name)) {
    await queryInterface.addIndex(table, fields, { ...options, name });
  }
};

module.exports = {
  async up(queryInterface, Sequelize) {
    let tables = await tableNames(queryInterface);

    if (!tables.includes('telegram_conversaciones')) {
      await queryInterface.createTable('telegram_conversaciones', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
        centro_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: 'centros', key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE'
        },
        telegram_id: { type: Sequelize.STRING(32), allowNull: false },
        cliente_id: {
          type: Sequelize.INTEGER,
          allowNull: true,
          references: { model: 'usuarios', key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'SET NULL'
        },
        historial: { type: Sequelize.JSONB, allowNull: false, defaultValue: [] },
        onboarding: { type: Sequelize.JSONB, allowNull: true },
        ultimo_mensaje_en: { type: Sequelize.DATE, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false }
      });
    }

    tables = await tableNames(queryInterface);
    if (!tables.includes('telegram_mensajes_entrantes')) {
      await queryInterface.createTable('telegram_mensajes_entrantes', {
        update_id: { type: Sequelize.STRING(32), primaryKey: true, allowNull: false },
        centro_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: 'centros', key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE'
        },
        telegram_id: { type: Sequelize.STRING(32), allowNull: false },
        chat_id: { type: Sequelize.STRING(32), allowNull: false },
        estado: { type: Sequelize.STRING(24), allowNull: false, defaultValue: 'processing' },
        respuesta: { type: Sequelize.TEXT, allowNull: true },
        respuesta_markup: { type: Sequelize.JSONB, allowNull: true },
        error: { type: Sequelize.TEXT, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false }
      });
    }

    await addIndexIfMissing(
      queryInterface,
      'telegram_conversaciones',
      ['centro_id', 'telegram_id'],
      'unique_telegram_conversation_per_center',
      { unique: true }
    );
    await addIndexIfMissing(
      queryInterface,
      'telegram_mensajes_entrantes',
      ['centro_id', 'telegram_id'],
      'idx_telegram_inbound_center_sender'
    );
  },

  async down(queryInterface) {
    const tables = await tableNames(queryInterface);
    if (tables.includes('telegram_mensajes_entrantes')) {
      await queryInterface.dropTable('telegram_mensajes_entrantes');
    }
    if (tables.includes('telegram_conversaciones')) {
      await queryInterface.dropTable('telegram_conversaciones');
    }
  }
};
