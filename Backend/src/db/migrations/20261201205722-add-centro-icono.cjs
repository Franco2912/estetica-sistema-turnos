'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable('centros');

    if (!columns.icono_url) {
      await queryInterface.addColumn('centros', 'icono_url', {
        type: Sequelize.STRING(255),
        allowNull: true
      });
    }
  },

  async down(queryInterface) {
    const columns = await queryInterface.describeTable('centros');

    if (columns.icono_url) {
      await queryInterface.removeColumn('centros', 'icono_url');
    }
  }
};
