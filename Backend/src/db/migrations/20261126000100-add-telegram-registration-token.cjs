'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable('telegram_conversaciones');
    if (!columns.registro_token_hash) {
      await queryInterface.addColumn('telegram_conversaciones', 'registro_token_hash', {
        type: Sequelize.STRING(64),
        allowNull: true
      });
    }
    if (!columns.registro_token_expira_en) {
      await queryInterface.addColumn('telegram_conversaciones', 'registro_token_expira_en', {
        type: Sequelize.DATE,
        allowNull: true
      });
    }

    const indexes = await queryInterface.showIndex('telegram_conversaciones');
    if (!indexes.some(index => index.name === 'unique_telegram_registration_token')) {
      await queryInterface.addIndex('telegram_conversaciones', ['registro_token_hash'], {
        unique: true,
        name: 'unique_telegram_registration_token'
      });
    }
  },

  async down(queryInterface) {
    const indexes = await queryInterface.showIndex('telegram_conversaciones');
    if (indexes.some(index => index.name === 'unique_telegram_registration_token')) {
      await queryInterface.removeIndex('telegram_conversaciones', 'unique_telegram_registration_token');
    }

    const columns = await queryInterface.describeTable('telegram_conversaciones');
    if (columns.registro_token_expira_en) {
      await queryInterface.removeColumn('telegram_conversaciones', 'registro_token_expira_en');
    }
    if (columns.registro_token_hash) {
      await queryInterface.removeColumn('telegram_conversaciones', 'registro_token_hash');
    }
  }
};
