// Mesmo roteiro de circuitos para o comparador e a cena de referência.
export async function iluminar(js, hora) {
  const l = +(hora === 'noite');
  const luzes = {time:l*2,sala:l,jantar:l,luminaria:l,abajures:l,cozinha:l,banheiro:1,'tv-sala':0};
  await js(`(()=>{
    casa.paused=true;
    const {target}=casa;
    for(const id of Object.keys(target)) target[id]=0;
    Object.assign(target,${JSON.stringify(luzes)});
    for(let i=0;i<60;i++) casa.advance(.08);
  })()`);
  return luzes;
}
