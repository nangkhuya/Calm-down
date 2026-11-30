import assert from 'node:assert/strict';
import test from 'node:test';
import { assignPelletsToAgents } from './koiSimulation.ts';

test('assignPelletsToAgents assigns at most 2 nearest koi per pellet to avoid clumping', () => {
  const agents = [
    { id: 0, x: 0.1, z: 0.0, assignedPelletId: null as number | null, peckTimer: 0 },
    { id: 1, x: 0.4, z: 0.0, assignedPelletId: null as number | null, peckTimer: 0 },
    { id: 2, x: 0.8, z: 0.0, assignedPelletId: null as number | null, peckTimer: 0 },
    { id: 3, x: 2.0, z: 0.0, assignedPelletId: null as number | null, peckTimer: 0 },
  ];
  const pellets = [{ id: 10, x: 0.0, z: 0.0, eaten: false }];

  assignPelletsToAgents(agents, pellets, agents.length, 2);

  const assignedTo10 = agents.filter((a) => a.assignedPelletId === 10);
  assert.equal(assignedTo10.length, 2);
  assert.equal(agents[2].assignedPelletId, null);
  assert.equal(agents[3].assignedPelletId, null);
});

test('assignPelletsToAgents distributes across multiple pellets and clears eaten pellets', () => {
  const agents = [
    { id: 0, x: -2.0, z: 0.0, assignedPelletId: 99 as number | null, peckTimer: 0 },
    { id: 1, x: 2.0, z: 0.0, assignedPelletId: null as number | null, peckTimer: 0 },
  ];
  const pellets = [
    { id: 1, x: -1.8, z: 0.0, eaten: false },
    { id: 2, x: 1.8, z: 0.0, eaten: false },
    { id: 99, x: 0.0, z: 0.0, eaten: true },
  ];

  assignPelletsToAgents(agents, pellets, agents.length, 2);
  assert.equal(agents[0].assignedPelletId, 1);
  assert.equal(agents[1].assignedPelletId, 2);
});
