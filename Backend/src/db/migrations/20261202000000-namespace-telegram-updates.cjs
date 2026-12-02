'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('telegram_mensajes_entrantes', 'update_id', {
      type: Sequelize.STRING(64),
      allowNull: false
    });
    await queryInterface.sequelize.query(`
      UPDATE telegram_mensajes_entrantes
      SET update_id = centro_id::text || ':' || update_id
      WHERE update_id !~ ('^' || centro_id::text || ':')
    `);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.query(`
      UPDATE telegram_mensajes_entrantes
      SET update_id = regexp_replace(update_id, '^' || centro_id::text || ':', '')
      WHERE update_id ~ ('^' || centro_id::text || ':')
    `);
    await queryInterface.changeColumn('telegram_mensajes_entrantes', 'update_id', {
      type: Sequelize.STRING(32),
      allowNull: false
    });
  }
};
