'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable('centros');

    if (!columns.banner_position_x) {
      await queryInterface.addColumn('centros', 'banner_position_x', {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 50
      });
    }

    if (!columns.banner_position_y) {
      await queryInterface.addColumn('centros', 'banner_position_y', {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 50
      });
    }

    await queryInterface.bulkUpdate(
      'centros',
      { banner_url: null },
      { banner_url: 'https://images.unsplash.com/photo-1560066984-138adab4c035' }
    );
  },

  async down(queryInterface) {
    const columns = await queryInterface.describeTable('centros');

    if (columns.banner_position_y) {
      await queryInterface.removeColumn('centros', 'banner_position_y');
    }

    if (columns.banner_position_x) {
      await queryInterface.removeColumn('centros', 'banner_position_x');
    }
  }
};
