export const CSV_TEMPLATE = `type,name,latitude,longitude,courier_count
warehouse,Central Warehouse,44.8168,20.4602,3
delivery,Kalemegdan,44.8233,20.4508,
delivery,Vukov Spomenik,44.8030,20.4855,
delivery,Tašmajdan,44.8106,20.4683,
delivery,Slavija,44.8034,20.4662,
delivery,Hram Svetog Save,44.7982,20.4695,
delivery,Autokomanda,44.7877,20.4784,
delivery,Ada Ciganlija,44.7899,20.3983,
delivery,Banovo Brdo,44.7797,20.4195,
delivery,Zemun Kej,44.8432,20.4014,
delivery,Novi Beograd Arena,44.8149,20.4173,
`;

export function downloadCSVTemplate() {
  const blob = new Blob([CSV_TEMPLATE], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = "delivery-scenario-template.csv";

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}