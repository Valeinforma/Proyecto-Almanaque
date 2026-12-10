using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Backend.Migrations
{
    /// <inheritdoc />
    public partial class ConfiguracionTallerEImeiUnico : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "configuracion_taller",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false),
                    nombre = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    telefono = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    email = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    direccion = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_configuracion_taller", x => x.id);
                });

            // Antes del índice único: los IMEI vacíos pasan a NULL y, si
            // varios equipos comparten uno, lo conserva el más antiguo.
            migrationBuilder.Sql("UPDATE equipos SET imei = NULL WHERE btrim(imei) = '';");
            migrationBuilder.Sql(@"
                UPDATE equipos e SET imei = NULL
                WHERE e.imei IS NOT NULL
                  AND EXISTS (SELECT 1 FROM equipos o WHERE o.imei = e.imei AND o.id < e.id);");

            migrationBuilder.CreateIndex(
                name: "ix_equipos_imei",
                table: "equipos",
                column: "imei",
                unique: true,
                filter: "imei IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "configuracion_taller");

            migrationBuilder.DropIndex(
                name: "ix_equipos_imei",
                table: "equipos");
        }
    }
}
