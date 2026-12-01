'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable('centros');

    if (!columns.titulo_pagina) {
      await queryInterface.addColumn('centros', 'titulo_pagina', {
        type: Sequelize.STRING(150),
        allowNull: true
      });
    }

    if (!columns.descripcion_pagina) {
      await queryInterface.addColumn('centros', 'descripcion_pagina', {
        type: Sequelize.TEXT,
        allowNull: true
      });
    }
  },

  async down(queryInterface) {
    const columns = await queryInterface.describeTable('centros');

    if (columns.descripcion_pagina) {
      await queryInterface.removeColumn('centros', 'descripcion_pagina');
    }

    if (columns.titulo_pagina) {
      await queryInterface.removeColumn('centros', 'titulo_pagina');
    }
  }
};