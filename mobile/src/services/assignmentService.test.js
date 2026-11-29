import {createAssignmentService} from './assignmentService';
test('assignment sends ride, bid and confirmed amount without client ownership fields',async()=>{
  const rpc=jest.fn().mockResolvedValue({data:'ride'});
  await expect(createAssignmentService({rpc}).select('ride',{id:'bid',amount:150})).resolves.toBe('ride');
  expect(rpc).toHaveBeenCalledWith('assign_ride',{p_ride_id:'ride',p_bid_id:'bid',p_expected_amount:150});
});
test.each([['42501','Only the owner'],['22023','fare changed'],['23514','no longer available'],['23505','no longer available'],['unknown','retry the same selection']])('assignment handles %s safely',async(code,message)=>{
  const rpc=jest.fn().mockResolvedValue({error:{code,message:'private database information'}});
  await expect(createAssignmentService({rpc}).select('ride',{id:'bid',amount:150})).rejects.toThrow(message);
});
