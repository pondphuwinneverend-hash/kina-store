import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { fetchCatalog, fetchReviews } from "./catalog.server";

export const getCatalog = createServerFn({ method: "GET" }).handler(async () => fetchCatalog());

export const getReviews = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ productId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => fetchReviews(data.productId));
