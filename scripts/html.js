import { parse } from "parse5";
import { adapter } from "parse5-htmlparser2-tree-adapter";
import { selectAll, is } from "css-select";
import { textContent, nextElementSibling, removeElement } from "domutils";

// 取り込み処理で使う読み取り操作のみ。ページ内のスクリプトや外部リソースは実行・取得しない。
class Nodes {
  constructor(list) {
    this.nodes = list;
    this.length = list.length;
    this[0] = list[0];
  }
  get() {
    return this.nodes;
  }
  toArray() {
    return this.nodes.slice();
  }
  slice(a, b) {
    return new Nodes(this.nodes.slice(a, b));
  }
  eq(i) {
    const n = this.nodes.at(i);
    return new Nodes(n ? [n] : []);
  }
  first() {
    return this.eq(0);
  }
  last() {
    return this.eq(-1);
  }
  map(fn) {
    return new Nodes(
      this.nodes.map((e, i) => fn(i, e)).filter((x) => x != null),
    );
  }
  filter(fn) {
    return new Nodes(this.nodes.filter((e, i) => fn(i, e)));
  }
  each(fn) {
    this.nodes.forEach((e, i) => fn(i, e));
    return this;
  }
  attr(name) {
    return this[0]?.attribs?.[name];
  }
  text() {
    return this.nodes.map((e) => textContent(e)).join("");
  }
  find(selector) {
    return new Nodes(
      selectAll(
        selector,
        this.nodes.flatMap((n) => n.children || []),
      ),
    );
  }
  prevAll(selector) {
    const list = [];
    for (const el of this.nodes)
      for (let p = el.prev; p; p = p.prev)
        if (p.name && (!selector || is(p, selector))) list.push(p);
    return new Nodes([...new Set(list)]);
  }
  parent() {
    return new Nodes([
      ...new Set(this.nodes.map((e) => e.parent).filter(Boolean)),
    ]);
  }
  next(selector) {
    return new Nodes(
      this.nodes
        .map((e) => nextElementSibling(e))
        .filter((e) => e && (!selector || is(e, selector))),
    );
  }
  children(selector) {
    return new Nodes(
      this.nodes
        .flatMap((e) => e.children || [])
        .filter((e) => e.name && (!selector || is(e, selector))),
    );
  }
  remove() {
    this.nodes.forEach((e) => removeElement(e));
    return this;
  }
  [Symbol.iterator]() {
    return this.nodes[Symbol.iterator]();
  }
}
export function load(html) {
  const doc = parse(html, { treeAdapter: adapter });
  return (target) =>
    target instanceof Nodes
      ? target
      : typeof target === "string"
        ? new Nodes(selectAll(target, doc))
        : new Nodes(target ? [target] : []);
}
