'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable('centros');

    if (!columns.email) {
      await queryInterface.addColumn('centros', 'email', {
        type: Sequelize.STRING(100),
        allowNull: true
      });
    }

    if (!columns.activo) {
      await queryInterface.addColumn('centros', 'activo', {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true
      });
    }
  },

  async down(queryInterface) {
    const columns = await queryInterface.describeTable('centros');

    if (columns.activo) {
      await queryInterface.removeColumn('centros', 'activo');
    }

    if (columns.email) {
      await queryInterface.removeColumn('centros', 'email');
    }
  }
};
