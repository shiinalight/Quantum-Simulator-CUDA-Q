-- 3-qubit quantum simulator
-- Stores the statevector (8 amplitudes) in registers and applies one gate at a time.
-- Gates: H, X, Z, CNOT. These keep all amplitudes real, so no imaginary part is stored.
-- Number format: signed 16 bit with 14 fraction bits, so 1.0 = 16384.
library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity qsim3 is
  port (
    clk     : in  std_logic;
    rst     : in  std_logic;                     -- synchronous, sets the state to 000
    start   : in  std_logic;                     -- one clock pulse starts a gate
    gate    : in  std_logic_vector(1 downto 0);  -- 00 H, 01 X, 10 Z, 11 CNOT
    target  : in  unsigned(1 downto 0);          -- qubit 0 to 2
    control : in  unsigned(1 downto 0);          -- qubit 0 to 2, only for CNOT
    busy    : out std_logic;
    rd_addr : in  unsigned(2 downto 0);          -- which amplitude to read, qubit 0 = bit 0
    rd_amp  : out signed(15 downto 0)
  );
end entity;

architecture rtl of qsim3 is
  constant GATE_H    : std_logic_vector(1 downto 0) := "00";
  constant GATE_X    : std_logic_vector(1 downto 0) := "01";
  constant GATE_Z    : std_logic_vector(1 downto 0) := "10";
  constant ONE       : signed(15 downto 0) := to_signed(16384, 16);
  constant INV_SQRT2 : signed(15 downto 0) := to_signed(11585, 16);  -- 0.7071

  type state_t is array (0 to 7) of signed(15 downto 0);
  signal amp : state_t;

  signal running   : std_logic;
  signal pair      : unsigned(1 downto 0);       -- a gate changes 4 pairs, one per clock
  signal gate_r    : std_logic_vector(1 downto 0);
  signal target_r  : unsigned(1 downto 0);
  signal control_r : unsigned(1 downto 0);

  -- The two amplitudes of a pair differ only in the target qubit.
  -- Put a 0 at the target position into the 2-bit pair number.
  function low_index(p : unsigned(1 downto 0); t : unsigned(1 downto 0)) return unsigned is
  begin
    case t is
      when "00"   => return p & '0';
      when "01"   => return p(1) & '0' & p(0);
      when others => return '0' & p;
    end case;
  end function;

  function bit_mask(t : unsigned(1 downto 0)) return unsigned is
  begin
    case t is
      when "00"   => return "001";
      when "01"   => return "010";
      when others => return "100";
    end case;
  end function;

  -- Multiply by 1/sqrt(2) and round back to 14 fraction bits.
  function scale(v : signed(16 downto 0)) return signed is
    variable product : signed(32 downto 0);
  begin
    product := v * INV_SQRT2 + to_signed(8192, 33);
    return resize(shift_right(product, 14), 16);
  end function;

begin
  busy   <= running;
  rd_amp <= amp(to_integer(rd_addr));

  process (clk)
    variable i0, i1 : unsigned(2 downto 0);
    variable a, b   : signed(15 downto 0);
  begin
    if rising_edge(clk) then
      if rst = '1' then
        amp     <= (0 => ONE, others => (others => '0'));
        running <= '0';
        pair    <= "00";
      elsif running = '0' then
        if start = '1' then
          gate_r    <= gate;
          target_r  <= target;
          control_r <= control;
          pair      <= "00";
          running   <= '1';
        end if;
      else
        i0 := low_index(pair, target_r);
        i1 := i0 or bit_mask(target_r);
        a  := amp(to_integer(i0));
        b  := amp(to_integer(i1));

        case gate_r is
          when GATE_H =>
            amp(to_integer(i0)) <= scale(resize(a, 17) + resize(b, 17));
            amp(to_integer(i1)) <= scale(resize(a, 17) - resize(b, 17));
          when GATE_X =>
            amp(to_integer(i0)) <= b;
            amp(to_integer(i1)) <= a;
          when GATE_Z =>
            amp(to_integer(i1)) <= -b;
          when others =>                         -- CNOT: swap only where the control is 1
            if (i0 and bit_mask(control_r)) /= "000" then
              amp(to_integer(i0)) <= b;
              amp(to_integer(i1)) <= a;
            end if;
        end case;

        if pair = "11" then
          running <= '0';
        end if;
        pair <= pair + 1;
      end if;
    end if;
  end process;
end architecture;
