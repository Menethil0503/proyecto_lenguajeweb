import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const trabajadorSchema = new Schema(
  {
    nombre: { type: String, required: true, trim: true, maxlength: 80 },
    activo: { type: Boolean, default: true, index: true },
    qrToken: { type: String, unique: true, sparse: true, trim: true },
    qrTokenIniciar: { type: String, unique: true, sparse: true, trim: true },
    qrTokenFinalizar: { type: String, unique: true, sparse: true, trim: true },
  },
  { timestamps: true, collection: "trabajadores" },
);

export type TrabajadorDoc = InferSchemaType<typeof trabajadorSchema>;

export const Trabajador: Model<TrabajadorDoc> =
  (models.Trabajador as Model<TrabajadorDoc>) ?? model<TrabajadorDoc>("Trabajador", trabajadorSchema);