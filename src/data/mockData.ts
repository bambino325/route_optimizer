export interface Location {
  id: number;
  name: string;
  lat: number;
  lng: number;
}

export const warehouse: Location = {
  id: 0,
  name: "Central Warehouse (Trg Republike)",
  lat: 44.8168,
  lng: 20.4602,
};

export const deliveries: Location[] = [
  {
    id: 1,
    name: "Kalemegdan",
    lat: 44.8233,
    lng: 20.4508,
  },
  {
    id: 2,
    name: "Vukov Spomenik",
    lat: 44.8030,
    lng: 20.4855,
  },
  {
    id: 3,
    name: "Tašmajdan",
    lat: 44.8106,
    lng: 20.4683,
  },
  {
    id: 4,
    name: "Slavija",
    lat: 44.8034,
    lng: 20.4662,
  },
  {
    id: 5,
    name: "Hram Svetog Save",
    lat: 44.7982,
    lng: 20.4695,
  },
  {
    id: 6,
    name: "Autokomanda",
    lat: 44.7877,
    lng: 20.4784,
  },
  {
    id: 7,
    name: "Ada Ciganlija",
    lat: 44.7899,
    lng: 20.3983,
  },
  {
    id: 8,
    name: "Banovo Brdo",
    lat: 44.7797,
    lng: 20.4195,
  },
  {
    id: 9,
    name: "Zemun Kej",
    lat: 44.8432,
    lng: 20.4014,
  },
  {
    id: 10,
    name: "Novi Beograd (Arena)",
    lat: 44.8149,
    lng: 20.4173,
  },
];