function features(text) {
  const value = text.toLowerCase().replace(/테라스|수반|바닥|실내|원통|서쪽|남쪽|동쪽|북쪽/gu,'').replace(/[^가-힣a-z]/gu, '');
  const vector = new Map();
  for (let n=1;n<=4;n++) for(let i=0;i<=value.length-n;i++) {
    vector.set(value.slice(i,i+n), [0,.2,1,1.3,1.45][n]);
  }
  return vector;
}

export function train(examples, normalize = text => text) {
  const labels = Object.keys(examples);
  const samples = labels.flatMap((label,i)=>examples[label].split('|').map(s=>[features(normalize(s)),i]));
  const weights = new Map();
  for (const [v] of samples) for (const key of v.keys()) weights.set(key, new Float32Array(labels.length));
  function predict(v) {
    const scores = new Float32Array(labels.length);
    for(const [feature,value] of v){
      const row = weights.get(feature);
      if (row) for(let k=0;k<row.length;k++) scores[k]+=row[k]*value;
    }
    return scores;
  }
  // Multinomial logistic regression with softmax cross-entropy.
  for(let epoch=0;epoch<24;epoch++) for(const [v,y] of samples) {
    const scores=predict(v);
    const max = Math.max(...scores);
    const exp=scores.map(x=>Math.exp(x-max));
    const sum=exp.reduce((a,b)=>a+b,0);
    for(const [key,value] of v) {
      const row=weights.get(key);
      for(let k=0;k<row.length;k++) row[k]+=.085*value*((k===y?1:0)-exp[k]/sum);
    }
  }
  return function classify(text, allowed) {
    const scores = predict(features(normalize(text)));
    const ranked = Array.from(scores, (value,i)=>({value,label:labels[i]}))
      .filter(row=>!allowed || allowed.includes(row.label)).sort((a,b)=>b.value-a.value);
    const [best,second]=ranked;
    return best.value>=1.25 && best.value-(second?.value ?? 0)>.64 ? best.label : null;
  };
}
