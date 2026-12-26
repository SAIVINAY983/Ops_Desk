import assert from 'node:assert/strict';
import { validateMaintenanceInput } from '../src/validators/asset.validator.js';
import {
  validateCreateWorkflowInput,
  validateUpdateWorkflowInput,
} from '../src/validators/workflow.validator.js';
import {
  validateStatusUpdateInput,
  validateUpdateTicketInput,
} from '../src/validators/ticket.validator.js';
import { USER_ROLES } from '../src/models/User.js';

const workflowRule = {
  name: 'Boolean validation',
  trigger: 'ticket.created',
  actions: [{ type: 'SET_PRIORITY', params: { priority: 'High' } }],
};

assert.equal(validateCreateWorkflowInput(workflowRule).isActive, true);
assert.equal(validateCreateWorkflowInput({ ...workflowRule, isActive: false }).isActive, false);
assert.equal(validateCreateWorkflowInput({ ...workflowRule, isActive: true }).isActive, true);
assert.throws(
  () => validateCreateWorkflowInput({ ...workflowRule, isActive: 'false' }),
  (error) => error.statusCode === 400
);

assert.deepEqual(validateUpdateWorkflowInput({ isActive: false }), { isActive: false });
assert.deepEqual(validateUpdateWorkflowInput({ isActive: true }), { isActive: true });
assert.throws(
  () => validateUpdateWorkflowInput({ isActive: 'false' }),
  (error) => error.statusCode === 400
);

const maintenanceInput = { maintenanceType: 'Preventive', summary: 'Routine check' };
assert.equal(validateMaintenanceInput(maintenanceInput).moveToMaintenance, false);
assert.equal(
  validateMaintenanceInput({ ...maintenanceInput, moveToMaintenance: true }).moveToMaintenance,
  true
);
assert.equal(
  validateMaintenanceInput({ ...maintenanceInput, moveToMaintenance: false }).moveToMaintenance,
  false
);
assert.throws(
  () => validateMaintenanceInput({ ...maintenanceInput, moveToMaintenance: 'false' }),
  (error) => error.statusCode === 400
);

assert.equal(
  validateUpdateTicketInput({ resolutionNotes: '  Fixed the VPN client.  ' }, USER_ROLES.ADMIN)
    .resolutionNotes,
  'Fixed the VPN client.'
);
assert.equal(
  validateUpdateTicketInput({ resolutionNotes: '' }, USER_ROLES.ADMIN).resolutionNotes,
  ''
);
assert.equal(
  validateStatusUpdateInput({ status: 'Resolved', resolutionNotes: '  Fixed.  ' })
    .resolutionNotes,
  'Fixed.'
);
assert.equal(
  validateStatusUpdateInput({ status: 'Resolved', resolutionNotes: '' }).resolutionNotes,
  ''
);

for (const invalidResolutionNotes of [null, 42, true, [], {}]) {
  assert.throws(
    () =>
      validateUpdateTicketInput(
        { resolutionNotes: invalidResolutionNotes },
        USER_ROLES.ADMIN
      ),
    (error) => error.statusCode === 400
  );
  assert.throws(
    () =>
      validateStatusUpdateInput({
        status: 'Resolved',
        resolutionNotes: invalidResolutionNotes,
      }),
    (error) => error.statusCode === 400
  );
}

console.log('All focused validator tests passed.');
