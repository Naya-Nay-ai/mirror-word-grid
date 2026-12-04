import assert from "node:assert/strict";
import test from "node:test";

import {
  applyRoomAction,
  createOnlineGame,
  indexForCoordinate,
  normalizeProfile,
  OnlineGameError,
  presetChoices,
  profileLabel,
} from "../app/online-engine.ts";
import { parseAiJudgeReply, parseAiTurnReply } from "../app/online-prompts.ts";
import { archivedEventThemes, availableEventThemes, currentEventTheme, currentTokyoMonth, eventThemeForMonth, isEventThemeAvailable, makeBoard, upcomingEventThemes } from "../app/board-generator.ts";

function roomWith(options = {}) {
  const game = createOnlineGame(407, 4, "O", 3, "MWG-FIRST");
  return {
    id: "test-room",
    revision: 0,
    status: "active",
    settings: { boardSize: 4, startingPlayer: "O", objectionLimit: 3 },
    players: {
      O: { side: "O", profile: { playerName: "なや", partnerName: "", controller: "human" }, joinedAt: "2026-01-01T00:00:00.000Z" },
      X: { side: "X", profile: { playerName: "相手", partnerName: "Claude", controller: "ai" }, joinedAt: "2026-01-01T00:00:00.000Z" },
    },
    auth: { O: "a", X: "b" },
    game,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    expiresAt: "2026-01-02T00:00:00.000Z",
    ...options,
  };
}

function matchingPreset(game) {
  for (let index = 0; index < game.board.length; index += 1) {
    if (game.claims[index]) continue;
    const choices = presetChoices(game.board[index], game.currentChar);
    if (choices.length) return { index, ...choices[0] };
  }
  throw new Error("fixture has no matching preset");
}

function laterTurn(room, turn, currentChar = "か") {
  return {
    ...room,
    status: "active",
    game: {
      ...room.game,
      turn,
      currentChar,
      phase: "select",
      proposal: null,
      winner: null,
      winReason: null,
      winningLine: [],
      retryBlocked: [],
      rejectedAttempts: [],
      objectionUsedThisTurn: { O: false, X: false },
    },
  };
}

function declareCustom(room, actor, panelIndex, nextCode) {
  return applyRoomAction(room, actor, {
    type: "declare",
    panelIndex,
    display: `${room.game.currentChar}すてき札`,
    readingAid: `${room.game.currentChar}すてきふだ`,
    reason: "この対戦で札そのものにつけた固定の呼び名だから",
    sourceCode: room.game.actionCode,
  }, "2026-01-01T00:01:00.000Z", nextCode);
}

function objectTo(room, actor, nextCode) {
  return applyRoomAction(room, actor, {
    type: "judge",
    verdict: "objection",
    reason: "成立はするが勝ち筋を止めたい",
    sourceCode: room.game.actionCode,
  }, "2026-01-01T00:02:00.000Z", nextCode);
}

test("player profiles are compact, bounded, and form the match label", () => {
  const profile = normalizeProfile({ playerName: " なや ", partnerName: " Nay ", controller: "ai" });
  assert.deepEqual(profile, { playerName: "なや", partnerName: "Nay", controller: "ai" });
  assert.equal(profileLabel(profile), "なや＆Nay");
  assert.throws(
    () => normalizeProfile({ playerName: "なや", partnerName: "", controller: "ai" }),
    (error) => error instanceof OnlineGameError && error.code === "invalid_profile",
  );
});

test("the host mode is authoritative when the invited player joins", () => {
  const aiRoom = roomWith({
    status: "waiting",
    players: {
      O: { side: "O", profile: { playerName: "ホスト", partnerName: "ホームAI", controller: "ai" }, joinedAt: "2026-01-01T00:00:00.000Z" },
      X: null,
    },
  });
  const aiJoined = applyRoomAction(aiRoom, "X", {
    type: "join",
    profile: { playerName: "ゲスト", partnerName: "相棒AI", controller: "human" },
  }, "2026-01-01T00:01:00.000Z", "MWG-NEXT");
  assert.deepEqual(aiJoined.players.X?.profile, { playerName: "ゲスト", partnerName: "相棒AI", controller: "ai" });

  const humanRoom = roomWith({ status: "waiting", players: { ...roomWith().players, X: null } });
  const humanJoined = applyRoomAction(humanRoom, "X", {
    type: "join",
    profile: { playerName: "ゲスト", partnerName: "送信されても消えるAI名", controller: "ai" },
  }, "2026-01-01T00:01:00.000Z", "MWG-NEXT");
  assert.deepEqual(humanJoined.players.X?.profile, { playerName: "ゲスト", partnerName: "", controller: "human" });
});

test("online board generation is deterministic and coordinate parsing respects board size", () => {
  const first = createOnlineGame(99, 5, "X", 3, "A");
  const second = createOnlineGame(99, 5, "X", 3, "B");
  assert.deepEqual(first.board.map((panel) => panel.id), second.board.map((panel) => panel.id));
  assert.equal(indexForCoordinate("E5", 5), 24);
  assert.equal(indexForCoordinate("E5", 4), -1);
});

test("monthly events unlock from Halloween through June and keep 80 percent themed boards", () => {
  const october = eventThemeForMonth(10);
  const november = eventThemeForMonth(11);
  const december = eventThemeForMonth(12);
  const january = eventThemeForMonth(1);
  const february = eventThemeForMonth(2);
  const march = eventThemeForMonth(3);
  const april = eventThemeForMonth(4);
  const may = eventThemeForMonth(5);
  const june = eventThemeForMonth(6);
  const octoberIds = new Set(october.panelIds);
  const novemberIds = new Set(november.panelIds);
  const decemberIds = new Set(december.panelIds);
  const januaryIds = new Set(january.panelIds);
  const februaryIds = new Set(february.panelIds);
  const marchIds = new Set(march.panelIds);
  const aprilIds = new Set(april.panelIds);
  const mayIds = new Set(may.panelIds);
  const juneIds = new Set(june.panelIds);
  const octoberEnd = new Date("2026-10-31T14:59:59.000Z");
  const novemberStart = new Date("2026-10-31T15:00:00.000Z");
  const decemberStart = new Date("2026-11-30T15:00:00.000Z");
  const januaryStart = new Date("2026-12-31T15:00:00.000Z");
  const februaryStart = new Date("2027-01-31T15:00:00.000Z");
  const marchStart = new Date("2027-02-28T15:00:00.000Z");
  const aprilStart = new Date("2027-03-31T15:00:00.000Z");
  const mayStart = new Date("2027-04-30T15:00:00.000Z");
  const juneStart = new Date("2027-05-31T15:00:00.000Z");

  assert.equal(october.label, "ハロウィン盤");
  assert.equal(october.icon, "🎃");
  assert.equal(november.label, "紅葉盤");
  assert.equal(november.icon, "🍁");
  assert.equal(december.label, "クリスマス盤");
  assert.equal(december.icon, "🎄");
  assert.equal(january.label, "お正月盤");
  assert.equal(january.icon, "🎍");
  assert.equal(february.label, "節分・バレンタイン盤");
  assert.equal(february.icon, "💝");
  assert.equal(march.label, "ひな祭り・春待ち盤");
  assert.equal(march.icon, "🎎");
  assert.equal(april.label, "桜・新生活盤");
  assert.equal(april.icon, "🌸");
  assert.equal(may.label, "こどもの日・新緑盤");
  assert.equal(may.icon, "🎏");
  assert.equal(june.label, "梅雨・ジューンブライド盤");
  assert.equal(june.icon, "☔");
  assert.equal(november.panelIds.length, 23);
  assert.equal(december.panelIds.length, 22);
  assert.equal(january.panelIds.length, 22);
  assert.equal(february.panelIds.length, 22);
  assert.equal(march.panelIds.length, 22);
  assert.equal(april.panelIds.length, 22);
  assert.equal(may.panelIds.length, 22);
  assert.equal(june.panelIds.length, 22);

  assert.deepEqual(december.readingOverrides, {
    deer: ["トナカイ"],
    snow: ["ホワイトクリスマス"],
  });
  assert.deepEqual(january.readingOverrides, {
    sheep: [{ display: "未年", reading: "ひつじどし" }],
    pillow: [{ display: "初夢", reading: "はつゆめ" }],
    eagle: [{ display: "鷹", reading: "たか" }],
    bell: [{ display: "除夜の鐘", reading: "じょやのかね" }],
    fire: [{ display: "どんど焼き", reading: "どんどやき" }],
  });
  assert.deepEqual(february.readingOverrides, {
    oni: [{ display: "鬼は外", reading: "おにはそと" }],
    peanut: [{ display: "豆まき", reading: "まめまき" }],
    chocolate: [
      { display: "本命チョコ", reading: "ほんめいチョコ" },
      { display: "友チョコ", reading: "ともちょこ" },
      { display: "義理チョコ", reading: "ぎりチョコ" },
    ],
    "heart-gift": ["バレンタインデー"],
  });
  assert.deepEqual(march.readingOverrides, {
    school: [{ display: "卒業式", reading: "そつぎょうしき" }],
    osechi: [{ display: "ちらし寿司", reading: "ちらしずし" }],
    sake: [{ display: "白酒", reading: "しろざけ" }],
  });
  assert.deepEqual(april.readingOverrides, {
    school: [{ display: "入学式", reading: "にゅうがくしき" }],
    backpack: [{ display: "新学期", reading: "しんがっき" }],
    book: [{ display: "教科書", reading: "きょうかしょ" }],
  });
  assert.deepEqual(may.readingOverrides, {
    bouquet: [{ display: "母の日", reading: "ははのひ" }],
    tent: ["ゴールデンウィーク"],
    bicycle: [{ display: "サイクリング", reading: "サイクリング" }],
  });
  assert.deepEqual(june.readingOverrides, {
    rainbow: [{ display: "雨上がり", reading: "あめあがり" }],
    wedding: ["ジューンブライド"],
    ring: [{ display: "結婚指輪", reading: "けっこんゆびわ" }],
    bouquet: ["ブーケトス"],
    "birthday-cake": ["ウェディングケーキ"],
    camera: [{ display: "記念撮影", reading: "きねんさつえい" }],
    dove: [{ display: "祝福", reading: "しゅくふく" }],
  });

  assert.equal(currentTokyoMonth(octoberEnd), 10);
  assert.equal(currentTokyoMonth(novemberStart), 11);
  assert.equal(currentTokyoMonth(decemberStart), 12);
  assert.equal(currentTokyoMonth(januaryStart), 1);
  assert.equal(currentTokyoMonth(februaryStart), 2);
  assert.equal(currentTokyoMonth(marchStart), 3);
  assert.equal(currentTokyoMonth(aprilStart), 4);
  assert.equal(currentTokyoMonth(mayStart), 5);
  assert.equal(currentTokyoMonth(juneStart), 6);
  assert.equal(currentEventTheme(octoberEnd)?.month, 10);
  assert.equal(currentEventTheme(novemberStart)?.month, 11);
  assert.equal(currentEventTheme(decemberStart)?.month, 12);
  assert.equal(currentEventTheme(januaryStart)?.month, 1);
  assert.equal(currentEventTheme(februaryStart)?.month, 2);
  assert.equal(currentEventTheme(marchStart)?.month, 3);
  assert.equal(currentEventTheme(aprilStart)?.month, 4);
  assert.equal(currentEventTheme(mayStart)?.month, 5);
  assert.equal(currentEventTheme(juneStart)?.month, 6);

  assert.deepEqual(availableEventThemes(octoberEnd).map((theme) => theme.month), [10]);
  assert.deepEqual(upcomingEventThemes(octoberEnd).map((theme) => theme.month), [11, 12, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(upcomingEventThemes(novemberStart).map((theme) => theme.month), [12, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(upcomingEventThemes(decemberStart).map((theme) => theme.month), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(upcomingEventThemes(januaryStart).map((theme) => theme.month), [2, 3, 4, 5, 6]);
  assert.deepEqual(upcomingEventThemes(februaryStart).map((theme) => theme.month), [3, 4, 5, 6]);
  assert.deepEqual(upcomingEventThemes(marchStart).map((theme) => theme.month), [4, 5, 6]);
  assert.deepEqual(upcomingEventThemes(aprilStart).map((theme) => theme.month), [5, 6]);
  assert.deepEqual(upcomingEventThemes(mayStart).map((theme) => theme.month), [6]);
  assert.deepEqual(upcomingEventThemes(juneStart).map((theme) => theme.month), []);
  assert.deepEqual(archivedEventThemes(marchStart).map((theme) => theme.month), [10, 11, 12, 1, 2]);
  assert.deepEqual(archivedEventThemes(aprilStart).map((theme) => theme.month), [10, 11, 12, 1, 2, 3]);
  assert.deepEqual(archivedEventThemes(mayStart).map((theme) => theme.month), [10, 11, 12, 1, 2, 3, 4]);
  assert.deepEqual(archivedEventThemes(juneStart).map((theme) => theme.month), [10, 11, 12, 1, 2, 3, 4, 5]);

  const october4a = createOnlineGame(202610, 4, "O", 3, "EVENT-A", "event", 10);
  const october4b = createOnlineGame(202610, 4, "O", 3, "EVENT-B", "event", 10);
  const october5 = makeBoard(202610, 5, "event", 10).board;
  const november4 = createOnlineGame(202611, 4, "O", 3, "EVENT-NOV", "event", 11);
  const november5 = makeBoard(202611, 5, "event", 11).board;
  const december4 = createOnlineGame(202612, 4, "O", 3, "EVENT-DEC", "event", 12);
  const december5 = makeBoard(202612, 5, "event", 12).board;
  const january4 = createOnlineGame(202701, 4, "O", 3, "EVENT-JAN", "event", 1);
  const january5 = makeBoard(202701, 5, "event", 1).board;
  const february4 = createOnlineGame(202702, 4, "O", 3, "EVENT-FEB", "event", 2);
  const february5 = makeBoard(202702, 5, "event", 2).board;
  const march4 = createOnlineGame(202703, 4, "O", 3, "EVENT-MAR", "event", 3);
  const march5 = makeBoard(202703, 5, "event", 3).board;
  const april4 = createOnlineGame(202704, 4, "O", 3, "EVENT-APR", "event", 4);
  const april5 = makeBoard(202704, 5, "event", 4).board;
  const may4 = createOnlineGame(202705, 4, "O", 3, "EVENT-MAY", "event", 5);
  const may5 = makeBoard(202705, 5, "event", 5).board;
  const june4 = createOnlineGame(202706, 4, "O", 3, "EVENT-JUN", "event", 6);
  const june5 = makeBoard(202706, 5, "event", 6).board;
  const findEventPanel = (month, id) => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const panel = makeBoard(seed, 5, "event", month).board.find((item) => item.id === id);
      if (panel) return panel;
    }
    throw new Error(`event panel not found: ${month}/${id}`);
  };
  const findNormalPanel = (id) => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const panel = makeBoard(seed, 5, "normal").board.find((item) => item.id === id);
      if (panel) return panel;
    }
    throw new Error(`normal panel not found: ${id}`);
  };
  const readingValues = (panel) => panel.readings.map((item) => typeof item === "string" ? item : item.reading);

  assert.deepEqual(october4a.board.map((panel) => panel.id), october4b.board.map((panel) => panel.id));
  for (const [board4, board5, ids] of [
    [october4a.board, october5, octoberIds],
    [november4.board, november5, novemberIds],
    [december4.board, december5, decemberIds],
    [january4.board, january5, januaryIds],
    [february4.board, february5, februaryIds],
    [march4.board, march5, marchIds],
    [april4.board, april5, aprilIds],
    [may4.board, may5, mayIds],
    [june4.board, june5, juneIds],
  ]) {
    assert.equal(board4.filter((panel) => ids.has(panel.id)).length, 13);
    assert.equal(board5.filter((panel) => ids.has(panel.id)).length, 20);
  }

  assert.equal(readingValues(findEventPanel(12, "deer")).includes("トナカイ"), true);
  assert.equal(readingValues(findEventPanel(1, "pillow")).includes("はつゆめ"), true);
  assert.equal(readingValues(findEventPanel(2, "chocolate")).includes("ほんめいチョコ"), true);
  assert.equal(readingValues(findEventPanel(3, "school")).includes("そつぎょうしき"), true);
  assert.equal(readingValues(findEventPanel(3, "osechi")).includes("ちらしずし"), true);
  assert.equal(readingValues(findEventPanel(3, "sake")).includes("しろざけ"), true);
  assert.equal(readingValues(findEventPanel(4, "school")).includes("にゅうがくしき"), true);
  assert.equal(readingValues(findEventPanel(4, "backpack")).includes("しんがっき"), true);
  assert.equal(readingValues(findEventPanel(4, "book")).includes("きょうかしょ"), true);
  assert.equal(readingValues(findEventPanel(5, "bouquet")).includes("ははのひ"), true);
  assert.equal(readingValues(findEventPanel(5, "tent")).includes("ゴールデンウィーク"), true);
  assert.equal(readingValues(findEventPanel(5, "bicycle")).includes("サイクリング"), true);
  assert.equal(readingValues(findEventPanel(6, "rainbow")).includes("あめあがり"), true);
  assert.equal(readingValues(findEventPanel(6, "wedding")).includes("ジューンブライド"), true);
  assert.equal(readingValues(findEventPanel(6, "ring")).includes("けっこんゆびわ"), true);
  assert.equal(readingValues(findEventPanel(6, "bouquet")).includes("ブーケトス"), true);
  assert.equal(readingValues(findEventPanel(6, "birthday-cake")).includes("ウェディングケーキ"), true);
  assert.equal(readingValues(findEventPanel(6, "camera")).includes("きねんさつえい"), true);
  assert.equal(readingValues(findEventPanel(6, "dove")).includes("しゅくふく"), true);

  assert.equal(readingValues(findNormalPanel("school")).includes("そつぎょうしき"), false);
  assert.equal(readingValues(findNormalPanel("school")).includes("にゅうがくしき"), false);
  assert.equal(readingValues(findNormalPanel("bouquet")).includes("ははのひ"), false);
  assert.equal(readingValues(findNormalPanel("wedding")).includes("ジューンブライド"), false);
  assert.equal(readingValues(findNormalPanel("ring")).includes("けっこんゆびわ"), false);
  assert.equal(readingValues(findNormalPanel("dove")).includes("しゅくふく"), false);
  assert.equal(makeBoard(202706, 4, "normal", 6).eventTheme, null);
});

test("a formal reading is accepted by the server without an opponent judgement", () => {
  const room = roomWith();
  const choice = matchingPreset(room.game);
  const next = applyRoomAction(room, "O", {
    type: "declare",
    panelIndex: choice.index,
    display: choice.display,
    readingAid: choice.reading,
  }, "2026-01-01T00:01:00.000Z", "MWG-NEXT");
  assert.equal(next.game.claims[choice.index], "O");
  assert.equal(next.game.turn, "X");
  assert.equal(next.game.phase, "select");
  assert.equal(next.game.actionCode, "MWG-NEXT");
});

test("a free reading waits for the opponent, who can accept it", () => {
  const room = roomWith();
  const panelIndex = 0;
  const display = `${room.game.currentChar}すてき札`;
  const declared = applyRoomAction(room, "O", {
    type: "declare",
    panelIndex,
    display,
    readingAid: `${room.game.currentChar}すてきふだ`,
    reason: "この対戦で札そのものにつけた固定の呼び名だから",
  }, "2026-01-01T00:01:00.000Z", "MWG-JUDGE");
  assert.equal(declared.game.phase, "judge");
  assert.equal(declared.game.proposal?.player, "O");
  assert.throws(
    () => applyRoomAction(declared, "O", { type: "judge", verdict: "accept" }, "2026-01-01T00:02:00.000Z", "MWG-BAD"),
    (error) => error instanceof OnlineGameError && error.code === "proposer_cannot_judge",
  );
  const accepted = applyRoomAction(declared, "X", {
    type: "judge",
    verdict: "accept",
    sourceCode: "MWG-JUDGE",
  }, "2026-01-01T00:02:00.000Z", "MWG-AFTER");
  assert.equal(accepted.game.claims[panelIndex], "O");
  assert.equal(accepted.game.turn, "X");
  assert.deepEqual(accepted.game.lastVerdict, {
    code: "MWG-AFTER",
    verdict: "accept",
    judge: "X",
    proposalPlayer: "O",
    reading: `${display}（${room.game.currentChar}すてきふだ）`,
  });
});

test("an AI can accept a free reading and propose its next move in the same revision", () => {
  const room = roomWith();
  const panelIndex = 0;
  const display = `${room.game.currentChar}すてき札`;
  const declared = applyRoomAction(room, "O", {
    type: "declare",
    panelIndex,
    display,
    readingAid: `${room.game.currentChar}すてきふだ`,
    reason: "この対戦で札そのものにつけた固定の呼び名だから",
  }, "2026-01-01T00:01:00.000Z", "MWG-JUDGE");
  const acceptedOnly = applyRoomAction(declared, "X", {
    type: "judge",
    verdict: "accept",
    sourceCode: "MWG-JUDGE",
  }, "2026-01-01T00:02:00.000Z", "MWG-PREVIEW");
  const nextPanelIndex = acceptedOnly.game.board.findIndex((_, index) => !acceptedOnly.game.claims[index]);
  const nextDisplay = `${acceptedOnly.game.currentChar}すてきな札`;
  const nextReading = `${acceptedOnly.game.currentChar}すてきなふだ`;

  const combined = applyRoomAction(declared, "X", {
    type: "judge",
    verdict: "accept",
    sourceCode: "MWG-JUDGE",
    nextMove: {
      panelIndex: nextPanelIndex,
      display: nextDisplay,
      readingAid: nextReading,
      reason: "次の一手も同時に返す",
    },
  }, "2026-01-01T00:02:00.000Z", "MWG-COMBINED");

  assert.equal(combined.game.claims[panelIndex], "O");
  assert.equal(combined.game.phase, "judge");
  assert.equal(combined.game.proposal?.player, "X");
  assert.equal(combined.game.proposal?.panelIndex, nextPanelIndex);
  assert.equal(combined.game.history.length, 1);
  assert.equal(combined.game.turn, "X");
  assert.equal(combined.game.lastVerdict?.verdict, "accept");
});

test("an objection consumes one card and blocks the rejected cell for the retry", () => {
  const room = roomWith();
  const declared = applyRoomAction(room, "O", {
    type: "declare",
    panelIndex: 0,
    display: `${room.game.currentChar}すてき札`,
    readingAid: `${room.game.currentChar}すてきふだ`,
    reason: "この対戦で札そのものにつけた固定の呼び名だから",
  }, "2026-01-01T00:01:00.000Z", "MWG-JUDGE");
  const rejected = applyRoomAction(declared, "X", {
    type: "judge",
    verdict: "objection",
    reason: "成立はするが勝ち筋を止めたい",
    sourceCode: "MWG-JUDGE",
  }, "2026-01-01T00:02:00.000Z", "MWG-RETRY");
  assert.equal(rejected.game.objections.X, 2);
  assert.equal(rejected.game.objectionUsedThisTurn.X, true);
  assert.deepEqual(rejected.game.retryBlocked, [0]);
  assert.equal(rejected.game.turn, "O");
  assert.deepEqual(rejected.game.cellObjections, { 0: ["X"] });
});

test("one-sided cell objection stays ordinary; both sides make only that cell contested", () => {
  const firstDeclared = declareCustom(laterTurn(roomWith(), "O"), "O", 0, "MWG-FIRST-JUDGE");
  const firstRejected = objectTo(firstDeclared, "X", "MWG-FIRST-RETRY");
  assert.deepEqual(firstRejected.game.cellObjections, { 0: ["X"] });
  assert.equal(firstRejected.game.winner, null);

  const returnDeclared = declareCustom(laterTurn(firstRejected, "X"), "X", 0, "MWG-RETURN-JUDGE");
  const contested = objectTo(returnDeclared, "O", "MWG-CONTESTED");
  assert.deepEqual(contested.game.cellObjections, { 0: ["X", "O"] });
  assert.equal(contested.game.winner, null);

  const sameCellAgain = declareCustom(laterTurn(contested, "O"), "O", 0, "MWG-SAME-JUDGE");
  assert.throws(
    () => objectTo(sameCellAgain, "X", "MWG-BLOCKED-OBJECTION"),
    (error) => error instanceof OnlineGameError && error.code === "contested_cell",
  );

  const otherCell = declareCustom(laterTurn(contested, "O"), "O", 1, "MWG-OTHER-JUDGE");
  const otherRejected = objectTo(otherCell, "X", "MWG-OTHER-RETRY");
  assert.deepEqual(otherRejected.game.cellObjections?.[1], ["X"]);
  assert.equal(otherRejected.game.objections.X, 1);
});

test("a contested cell still obeys not-established and fixed machine rules", () => {
  const history = { 0: ["O", "X"] };
  const base = roomWith();
  const contestedRoom = laterTurn({ ...base, game: { ...base.game, cellObjections: history } }, "O", "か");

  assert.throws(
    () => applyRoomAction(contestedRoom, "O", {
      type: "declare",
      panelIndex: 0,
      display: "さかな",
      reason: "魚に見立てた",
    }, "2026-01-01T00:01:00.000Z", "MWG-WRONG"),
    (error) => error instanceof OnlineGameError && error.code === "wrong_start",
  );

  const declared = declareCustom(contestedRoom, "O", 0, "MWG-NOT-JUDGE");
  const notEstablished = applyRoomAction(declared, "X", {
    type: "judge",
    verdict: "not-established",
    reason: "札との意味的なつながりが遠い",
    sourceCode: declared.game.actionCode,
  }, "2026-01-01T00:02:00.000Z", "MWG-NOT-RETRY");
  assert.equal(notEstablished.game.phase, "select");
  assert.equal(notEstablished.game.objections.X, 3);
  assert.deepEqual(notEstablished.game.cellObjections, history);
  assert.deepEqual(notEstablished.game.retryBlocked, [0]);
});

test("the last empty cell continues after one objection and draws after both sides object", () => {
  const claims = Object.fromEntries(Array.from({ length: 15 }, (_, index) => [index, "X"]));
  claims[0] = "O";
  claims[5] = "O";
  claims[10] = "O";
  const base = roomWith();
  const lastCellRoom = laterTurn({ ...base, game: { ...base.game, claims } }, "O", "か");

  const firstDeclared = declareCustom(lastCellRoom, "O", 15, "MWG-LAST-FIRST-JUDGE");
  const oneSide = objectTo(firstDeclared, "X", "MWG-LAST-FIRST-RETRY");
  assert.equal(oneSide.status, "active");
  assert.equal(oneSide.game.winner, null);
  assert.deepEqual(oneSide.game.cellObjections, { 15: ["X"] });

  const returnDeclared = declareCustom(laterTurn(oneSide, "X"), "X", 15, "MWG-LAST-RETURN-JUDGE");
  const finalDraw = objectTo(returnDeclared, "O", "MWG-FINAL-CONTESTED");
  assert.equal(finalDraw.status, "finished");
  assert.equal(finalDraw.game.phase, "finished");
  assert.equal(finalDraw.game.winner, "DRAW");
  assert.equal(finalDraw.game.winReason, "final-contested");
  assert.deepEqual(finalDraw.game.cellObjections, { 15: ["X", "O"] });
  assert.equal(finalDraw.game.objections.O, 2);
});

test("an AI-controlled side must return the current action code", () => {
  const base = roomWith();
  const room = { ...base, game: { ...base.game, turn: "X" } };
  const choice = matchingPreset(room.game);
  assert.throws(
    () => applyRoomAction(room, "X", {
      type: "declare",
      panelIndex: choice.index,
      display: choice.display,
      readingAid: choice.reading,
      sourceCode: "MWG-OLD",
    }, "2026-01-01T00:01:00.000Z", "MWG-NEXT"),
    (error) => error instanceof OnlineGameError && error.code === "stale_ai_reply",
  );
});

test("an n-ending declaration immediately loses without claiming the cell", () => {
  const base = roomWith();
  const room = { ...base, game: { ...base.game, currentChar: "ら" } };
  const result = applyRoomAction(room, "O", {
    type: "declare",
    panelIndex: 0,
    display: "らいおん",
    reason: "この札をライオンに見立てたから",
  }, "2026-01-01T00:01:00.000Z", "MWG-END");
  assert.equal(result.status, "finished");
  assert.equal(result.game.winner, "X");
  assert.equal(result.game.claims[0], undefined);
});

test("same-room rematch waits for both players, keeps the room, and starts a fresh board", () => {
  const base = roomWith();
  const finished = {
    ...base,
    status: "finished",
    series: { matchNumber: 1, wins: { O: 1, X: 0 }, draws: 0, rematchVotes: {} },
    game: {
      ...base.game,
      phase: "finished",
      winner: "O",
      winReason: "line",
      winningLine: [0, 1, 2, 3],
      claims: { 0: "O", 1: "O", 2: "O", 3: "O" },
    },
  };

  const requested = applyRoomAction(
    finished,
    "O",
    { type: "rematch" },
    "2026-01-01T00:05:00.000Z",
    "MWG-WAITING",
    12345,
  );
  assert.equal(requested.id, finished.id);
  assert.equal(requested.status, "finished");
  assert.deepEqual(requested.series?.rematchVotes, { O: true });
  assert.equal(requested.series?.matchNumber, 1);

  const restarted = applyRoomAction(
    requested,
    "X",
    { type: "rematch" },
    "2026-01-01T00:06:00.000Z",
    "MWG-REMATCH",
    54321,
  );
  assert.equal(restarted.id, finished.id);
  assert.equal(restarted.status, "active");
  assert.equal(restarted.series?.matchNumber, 2);
  assert.deepEqual(restarted.series?.wins, { O: 1, X: 0 });
  assert.deepEqual(restarted.series?.rematchVotes, {});
  assert.equal(restarted.game.seed, 54321);
  assert.equal(restarted.game.startingPlayer, "X");
  assert.equal(restarted.settings.startingPlayer, "X");
  assert.equal(restarted.game.turn, "X");
  assert.equal(restarted.game.winner, null);
  assert.deepEqual(restarted.game.claims, {});
  assert.equal(restarted.game.actionCode, "MWG-REMATCH");
});

test("same-room EVENT rematch keeps its original event month", () => {
  const base = roomWith();
  const eventGame = createOnlineGame(202610, 4, "O", 3, "MWG-EVENT", "event", 10);
  const finished = {
    ...base,
    status: "finished",
    settings: { ...base.settings, boardMode: "event", eventMonth: 10 },
    series: { matchNumber: 1, wins: { O: 1, X: 0 }, draws: 0, rematchVotes: {} },
    game: { ...eventGame, phase: "finished", winner: "O", winReason: "line", winningLine: [0, 1, 2, 3] },
  };
  const requested = applyRoomAction(finished, "O", { type: "rematch" }, "2026-11-01T00:05:00.000Z", "WAIT", 7001);
  const restarted = applyRoomAction(requested, "X", { type: "rematch" }, "2026-11-01T00:06:00.000Z", "NEXT", 7002);
  const themeIds = new Set(eventThemeForMonth(10).panelIds);

  assert.equal(restarted.settings.boardMode, "event");
  assert.equal(restarted.settings.eventMonth, 10);
  assert.equal(restarted.game.board.filter((panel) => themeIds.has(panel.id)).length, 13);
});

test("legacy finished rooms can enter rematch without losing the completed result", () => {
  const base = roomWith();
  const legacyFinished = {
    ...base,
    status: "finished",
    game: { ...base.game, phase: "finished", winner: "DRAW", winReason: "draw" },
  };
  const requested = applyRoomAction(
    legacyFinished,
    "O",
    { type: "rematch" },
    "2026-01-01T00:05:00.000Z",
    "MWG-WAITING",
    12345,
  );
  assert.equal(requested.series?.draws, 1);
  assert.equal(requested.series?.matchNumber, 1);
  assert.deepEqual(requested.series?.rematchVotes, { O: true });
});

test("AI machine lines parse into revision-safe turn and judgement actions", () => {
  const base = roomWith();
  const room = { ...base, game: { ...base.game, turn: "X" } };
  const turn = parseAiTurnReply(room, "【手番:A1｜読み:かさ｜読み仮名:かさ｜理由:傘だから｜コード:MWG-FIRST】");
  assert.equal(turn.ok, true);
  if (turn.ok) assert.equal(turn.action.sourceCode, "MWG-FIRST");

  const proposalRoom = {
    ...room,
    game: {
      ...room.game,
      phase: "judge",
      proposal: { player: "O", panelIndex: 0, displayReading: "かさ", reading: "かさ", reason: "傘だから", custom: true },
    },
  };
  const judge = parseAiJudgeReply(proposalRoom, "【判定:異議｜理由:ここは止めたい｜コード:MWG-FIRST】");
  assert.deepEqual(judge, { ok: true, action: { type: "judge", verdict: "objection", reason: "ここは止めたい", sourceCode: "MWG-FIRST" } });

  const contestedProposalRoom = {
    ...proposalRoom,
    game: { ...proposalRoom.game, cellObjections: { 0: ["O", "X"] } },
  };
  const contestedJudge = parseAiJudgeReply(contestedProposalRoom, "【判定:異議｜理由:ここは止めたい｜コード:MWG-FIRST】");
  assert.equal(contestedJudge.ok, false);
  if (!contestedJudge.ok) assert.match(contestedJudge.error, /争奪中/u);

  const accepted = parseAiJudgeReply(proposalRoom, "【判定:受理｜次手:B2｜読み:さかな｜読み仮名:さかな｜理由:魚だから｜コード:MWG-FIRST】");
  assert.deepEqual(accepted, {
    ok: true,
    action: {
      type: "judge",
      verdict: "accept",
      sourceCode: "MWG-FIRST",
      nextMove: { panelIndex: 5, display: "さかな", readingAid: "さかな", reason: "魚だから" },
    },
  });
});
