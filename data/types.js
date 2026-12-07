/* CV-08 飞行甲板 · 机种规格表
 *
 * 前四关的飞机其实是同一架：整备 8 / 6 秒、三个弹射位任选、滑行速度一样。
 * 那一阶段的变化全在甲板和规则上。从 C05 开始，机型本身成为变量：
 * 不同机型有不同的整备时间、滑行速度、可用弹射位，以及要不要折翼。
 *
 * 优先级约定（写在内核里）：关卡 rules 里显式给了 fuelTime / armTime /
 * taxiSpeed 就用关卡的（C01–C04 全都这么写），否则按机型规格。
 * 所以新机型要真正生效，关卡就不能再写这三个键。
 */
(function (root) {
  'use strict';

  var TYPES = {
    /* 单发轻型战斗机：前四关的主角，指标保持不变 */
    fa08: {
      id: 'fa08',
      name: 'FA-08「游隼」',
      short: '隼',
      shape: 'jet',
      cats: ['C1', 'C2', 'C3'],
      prep: { fuel: 8, arm: 6 },
      taxiSpeed: 7,
      ordNeed: 2,
      fold: false,
      foldTime: 0
    },

    /* 重型预警机：翼展太大，偏流板间距只够 1 号位；
     * 停机时必须折翼才能滑行；整备比战斗机慢一倍半；
     * 双发螺旋桨的尾流也更宽，1 号位的危险区向后延伸，盖住 P4 / P5。
     *
     * 它是电子战机，不挂弹：挂弹位对它来说就是「整备位」，
     * 上去做的是电子设备自检与校准（service），不是挂导弹。
     * ordNeed 为 0 表示「本机型不需要弹药」，弹射条件改看 serviced。 */
    ew08: {
      id: 'ew08',
      name: 'EW-08「哨兵」',
      short: '哨',
      shape: 'prop',
      cats: ['C1'],
      prep: { fuel: 12, service: 10 },
      taxiSpeed: 5,
      ordNeed: 0,
      service: true,
      fold: true,
      foldTime: 3,
      /* 预警机：升空之后全队转场变快（air.relay.factor）。
       * 它自己不挂弹、只能上 1 号位、整备最慢，所以放它出去
       * 一定挤掉一次战斗机的弹射——中继不是白送的。 */
      relay: true
    },

    /* 双发重型战斗机（多用途，兼顾对地打击）：挂的对地弹比空空弹重得多，
     * 整备时间最长、滑行最慢。
     * 2 号位的弹射行程是按轻型机算的，重锤上不去，只能走 1 号位和 3 号位。
     * 双发大推力，尾流比游隼宽一圈（blastScale），所以它排在甲板前段时，
     * 后面几个停机位都在危险区里——这是「重」在甲板上真正要付的代价。 */
    a08: {
      id: 'a08',
      name: 'A-08「重锤」',
      short: '锤',
      shape: 'heavy',
      cats: ['C1', 'C3'],
      prep: { fuel: 10, arm: 12 },
      taxiSpeed: 6,
      ordNeed: 2,
      fold: false,
      foldTime: 0,
      blastScale: 1.35
    }
  };

  root.TYPES = TYPES;
  if (typeof module !== 'undefined' && module.exports) module.exports = TYPES;
})(typeof window !== 'undefined' ? window : globalThis);
