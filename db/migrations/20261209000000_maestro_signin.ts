import type {Knex} from "knex";

// «Maestro-ээр нэвтрэх» (src/server/maestro-signin.ts): a person is found by
// their maestro user id; someone who only ever came by maestro has no
// password; a sign-in made in a popup reaches the preview's frame by a
// one-time code.
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable("users", (t) => {
    t.string("maestro_sub", 64).nullable().unique();
    t.string("password_hash", 300).nullable().alter();
  });
  await knex.schema.createTable("signin_codes", (t) => {
    t.string("code_hash", 64).primary();
    t.integer("user_id").notNullable().references("users.id")
      .onDelete("CASCADE");
    t.timestamp("expires_at", {useTz: true}).notNullable();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable("signin_codes");
  await knex.schema.alterTable("users", (t) => {
    t.dropColumn("maestro_sub");
  });
}
