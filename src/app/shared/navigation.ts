export const sections = [
  { title:'Workspace', links:[
    { name:'Dashboard', path:'/', icon:'th-large' },
    { name:'Sales orders', path:'/order', icon:'shopping-bag' },
    { name:'Inventory', path:'/items', icon:'cube' },
    { name:'Packing', path:'/packing', icon:'truck' },
  ] },
  { title:'Connections', links:[
    { name:'Integrations', path:'/integrations', icon:'plug' },
  ] },
];

export const connectors = ['eBay','Shopify','Amazon','QuickBooks','Xero','FedEx','UPS','Shippo']
  .map(name => ({name, path:'/integrations/' + name.toLowerCase()}));

export const destinations = [
  ...sections.flatMap(section => section.links),
  { name:'New order', path:'/order_form' }, { name:'Add product', path:'/product_form' },
  ...connectors,
];

export function routeInfo(url: string) {
  const path = url.split(/[?#]/)[0];
  const parent = path.startsWith('/order_') ? '/order' : path === '/product_form' ? '/items' :
    path.startsWith('/integrations/') ? '/integrations' : '';
  const name = destinations.find(link => link.path === path)?.name ??
    (path.startsWith('/order_edit/') ? 'Edit order' : path === '/purchase' ? 'Purchases' : 'Posts');
  return { path, name, parent: destinations.find(link => link.path === parent) };
}
