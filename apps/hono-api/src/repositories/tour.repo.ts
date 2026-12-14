import type { Tour, TourQuery } from "../schemas/tour.js";

type TourRecord = Tour & { internalNote: string };

// Fresh copy of the starting data (used at startup and by tests)
const seed = (): TourRecord[] => [
  { id: "T-001", title: "Ella Hiking Trip", price: 15000, internalNote: "Vendor commission 12%" },
  { id: "T-002", title: "Kandy City Tour", price: 8000, internalNote: "Guide contract ends in Jan" },
];

let tours = seed();
let nextId = tours.length + 1;

export const tourRepo = {
  list({ q, maxPrice, limit }: TourQuery) {
    return tours
      .filter((t) => !q || t.title.toLowerCase().includes(q.toLowerCase()))
      .filter((t) => maxPrice === undefined || t.price <= maxPrice)
      .slice(0, limit);
  },

  findById(id: string) {
    return tours.find((t) => t.id === id);
  },

  create(data: { title: string; price: number }) {
    const tour: TourRecord = {
      id: `T-${String(nextId++).padStart(3, "0")}`,
      ...data,
      internalNote: "Created via API",
    };
    tours.push(tour);
    return tour;
  },

  update(id: string, data: { title?: string; price?: number }) {
    const tour = tours.find((t) => t.id === id);
    if (!tour) return undefined;
    Object.assign(tour, data);
    return tour;
  },

  remove(id: string) {
    const index = tours.findIndex((t) => t.id === id);
    if (index === -1) return false;
    tours.splice(index, 1);
    return true;
  },

  // Tests only: restore the starting data
  reset() {
    tours = seed();
    nextId = tours.length + 1;
  },
};