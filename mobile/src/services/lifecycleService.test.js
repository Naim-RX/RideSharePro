import {createLifecycleService,lifecycleAction} from './lifecycleService';
test.each(['open','assigned','in_progress','completed','cancelled'])('actions for %s follow participant rules',status=>{
  expect(lifecycleAction('customer',status)?.status).toBe(['open','assigned'].includes(status)?'cancelled':undefined);
  expect(lifecycleAction('biker',status)?.status).toBe(status==='assigned'?'in_progress':status==='in_progress'?'completed':undefined);
  expect(lifecycleAction('admin',status)).toBeNull();
});
test('RPC uses only ride and requested status',async()=>{
  const rpc=jest.fn().mockResolvedValue({data:'ride'});await createLifecycleService({rpc}).transition('ride','completed');
  expect(rpc).toHaveBeenCalledWith('transition_ride',{p_ride_id:'ride',p_status:'completed'});
});
test.each([['42501','not permitted'],['23514','no longer available'],['network','retry the same action']])('safe %s errors',async(code,message)=>{
  await expect(createLifecycleService({rpc:async()=>({error:{code,message:'private details'}})}).transition('ride','cancelled')).rejects.toThrow(message);
});
