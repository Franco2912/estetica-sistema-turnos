'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('centros', {
        id: {
            allowNull: false,
            autoIncrement: true,
            primaryKey: true,
            type: Sequelize.INTEGER
        },
        nombre: {
            type: Sequelize.STRING,
            allowNull: false
        },
        slug: {
            type: Sequelize.STRING,
            allowNull: false,
            unique: true
        },
        direccion: {
            type: Sequelize.STRING,
            allowNull: true
        },
        telefono: {
            type: Sequelize.STRING,
            allowNull: true
        },
        banner_url: {
            type: Sequelize.STRING,
            allowNull: true
        },
        createdAt: {
            allowNull: false,
            type: Sequelize.DATE
        },
        updatedAt: {
            allowNull: false,
            type: Sequelize.DATE
        }
        });
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.dropTable('centros');
    }
};
