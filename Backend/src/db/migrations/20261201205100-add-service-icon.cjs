'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable('servicios');

    if (!columns.icono) {
      await queryInterface.addColumn('servicios', 'icono', {
        type: Sequelize.STRING(30),
        allowNull: true
      });
    }
  },

  async down(queryInterface) {
    const columns = await queryInterface.describeTable('servicios');

    if (columns.icono) {
      await queryInterface.removeColumn('servicios', 'icono');
    }
  }
};
