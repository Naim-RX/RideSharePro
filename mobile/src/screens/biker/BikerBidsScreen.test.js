import{fireEvent,render,screen}from'@testing-library/react-native';
import BikerBidsScreen from './BikerBidsScreen';
import{createBidService}from'../../services/bidService';
jest.mock('../../context/AuthContext',()=>({useAuth:()=>({session:{user:{id:'biker'}}})}));
jest.mock('@react-navigation/native',()=>({useFocusEffect:fn=>require('react').useEffect(fn,[fn])}));
jest.mock('../../services/bidService',()=>({createBidService:jest.fn(),subscribeBids:()=>()=>{}}));
test('failed archive pagination shows error without a stale load-more control',async()=>{
  const rows=Array.from({length:20},(_,index)=>({id:`bid-${index}`,amount:index+1,status:'pending',pickup_label:'Gate',destination_label:'Library',ride_status:'open'}));
  createBidService.mockReturnValue({mine:jest.fn().mockResolvedValueOnce(rows).mockRejectedValueOnce(new Error('Archive unavailable'))});
  await render(<BikerBidsScreen navigation={{navigate:jest.fn()}} />);
  await fireEvent.press(await screen.findByRole('button',{name:'Load more bids'}));
  expect(await screen.findByText('Archive unavailable')).toBeVisible();
  expect(screen.queryByRole('button',{name:'Load more bids'})).toBeNull();
});

test('accepted offers open the live assignment and stay visually distinct from pending rows',async()=>{
  createBidService.mockReturnValue({mine:async()=>[{id:'accepted',ride_id:'ride',amount:160,status:'accepted',pickup_label:'Gate',destination_label:'Library',ride_status:'assigned'},{id:'pending',ride_id:'open',amount:140,status:'pending',pickup_label:'Hall',destination_label:'Station',ride_status:'open'}]});
  const navigate=jest.fn();
  await render(<BikerBidsScreen navigation={{navigate}} />);
  expect(await screen.findByText('Pending offers')).toBeVisible();
  expect(screen.getByText('Accepted offers')).toBeVisible();
  await fireEvent.press(screen.getByRole('button',{name:'View assignment'}));
  expect(navigate).toHaveBeenCalledWith('Assignment',{rideId:'ride'});
});
