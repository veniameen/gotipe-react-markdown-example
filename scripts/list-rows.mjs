// Only follow checklists nested in checklists. A checkbox-looking string in
// a bullet, quote or code block is not evidence of an editable task.
function allTasks(item) {
  return item.type === "todoItem" &&
    item.children.every((list) => list.type === "todoList" && list.children.every(allTasks));
}

// The parser's row offsets already refer to the outer list. A parent's range
// includes its descendants. End its own row before the first nested marker
// so a subtask can never select its parent, even for identical labels.
export function* listRows(list, tree, offset, nested = false) {
  if (list.id !== tree.id || list.children.length !== tree.children.length) return;
  for (const [i, row] of tree.children.entries()) {
    if (offset !== undefined && (offset < row.start || offset > row.end)) continue;
    const item = list.children[i];
    if (item.id !== row.id || item.children.length !== row.children.length) continue;
    if (!item.children.length) {
      yield { item, row, checkboxOnly: nested };
      continue;
    }
    if (!nested && (list.type !== "todoList" || !allTasks(item))) continue;
    const end = row.children[0].start;
    if (offset === undefined || offset < end) {
      yield { item, row: { start: row.start, end }, checkboxOnly: true };
    }
    for (const [j, child] of row.children.entries()) {
      if (offset !== undefined && (offset < child.start || offset > child.end)) continue;
      yield* listRows(item.children[j], child, offset, true);
    }
  }
}
