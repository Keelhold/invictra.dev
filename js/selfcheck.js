// Reviewer self-check on /report/: counts the gaps for screen readers. The list itself works without JS (CSS shows each gap).
// Nothing is stored or sent.
const boxes = [...document.querySelectorAll('.sc-box')], sum = document.getElementById('sc-sum');
if (sum && boxes.length) {
  const show = () => {
    const gaps = boxes.filter(b => !b.checked).length;
    sum.textContent = gaps === 0 ? `No gaps: you can answer all ${boxes.length} with evidence.`
      : `${gaps} of ${boxes.length} questions are gaps. Each one shows what closes it.`;
  };
  document.documentElement.classList.add('sc-js');
  boxes.forEach(b => b.addEventListener('change', show));
  show();
}
