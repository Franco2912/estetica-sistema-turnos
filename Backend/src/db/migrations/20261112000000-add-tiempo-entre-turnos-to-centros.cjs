
'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable('centros');

    if (!columns.tiempo_entre_turnos) {
      await queryInterface.addColumn(
        'centros',
        'tiempo_entre_turnos',
        {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 10,
          validate: {
            isIn: [[0, 5, 10, 15, 20]]
          }
        }
      );
    }
  },

  async down(queryInterface) {
    const columns = await queryInterface.describeTable('centros');

    if (columns.tiempo_entre_turnos) {
      await queryInterface.removeColumn(
        'centros',
        'tiempo_entre_turnos'
      );
    }
  }
};
